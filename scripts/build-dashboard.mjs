#!/usr/bin/env node
// Turns Playwright's JSON report into three views of the same run:
//   1. an animated HTML dashboard          (site/runs/<run>/index.html)
//   2. the GitHub job summary with charts  ($GITHUB_STEP_SUMMARY)
//   3. a pull request comment              (pr-comment.md)
// It also keeps the history of the runs on main and the list of published runs.
//
// Usage: node scripts/build-dashboard.mjs [--results file] [--site dir] [--previous dir]
//                                          [--playwright-report dir]
// No dependencies: plain Node, so it runs anywhere the tests run.

import {
    appendFileSync,
    cpSync,
    existsSync,
    mkdirSync,
    readFileSync,
    writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const { values: args } = parseArgs({
    options: {
        results: { type: 'string', default: 'test-results/results.json' },
        site: { type: 'string', default: 'site' },
        previous: { type: 'string', default: 'gh-pages' },
        'playwright-report': { type: 'string' },
    },
});

const env = process.env;
const HISTORY_SIZE = 30;
const JOURNEY = ['Home', 'Shop', 'Cart', 'Stripe', 'Confirmation'];

// ---------------------------------------------------------------- read the run

const report = JSON.parse(readFileSync(args.results, 'utf8'));
const runNumber = env.GITHUB_RUN_NUMBER ?? 'local';
const repository = env.GITHUB_REPOSITORY ?? '';
const server = env.GITHUB_SERVER_URL ?? 'https://github.com';
const branch = env.GITHUB_HEAD_REF || env.GITHUB_REF_NAME || 'local';
const sha = env.GITHUB_SHA ?? '';
const isDefaultBranch =
    branch === (env.DEFAULT_BRANCH ?? 'main') && env.GITHUB_EVENT_NAME !== 'pull_request';
const pagesUrl = env.PAGES_URL ?? '';
const runUrl = pagesUrl ? `${pagesUrl}/runs/${runNumber}/` : '';
const startedAt = report.stats.startTime;

const tests = [];
const walk = (suite, file) => {
    for (const spec of suite.specs ?? []) {
        for (const test of spec.tests) tests.push(toTest(spec, test, file));
    }
    for (const child of suite.suites ?? []) walk(child, file);
};
for (const suite of report.suites) walk(suite, suite.file);

function toTest(spec, test, file) {
    const last = test.results.at(-1) ?? { steps: [], errors: [], duration: 0 };
    const status =
        test.expectedStatus === 'failed' && test.status === 'expected'
            ? 'known-bug'
            : { expected: 'passed', unexpected: 'failed', flaky: 'flaky', skipped: 'skipped' }[
                  test.status
              ];
    const steps = (last.steps ?? []).map((step) => ({
        title: step.title,
        page: JOURNEY.find((page) => step.title.startsWith(`${page} ·`)) ?? null,
        duration: Math.round(step.duration),
        failed: !!step.error,
    }));
    // A flaky test passed in the end: its error is the one of the attempt that failed.
    const failedAttempt = test.results.findLast((result) => result.errors?.length) ?? last;
    const error = failedAttempt.errors?.[0]?.message ?? '';
    const failedStep =
        status === 'failed' ? (steps.find((step) => step.failed) ?? steps.at(-1)) : undefined;
    return {
        title: spec.title,
        file,
        project: test.projectName,
        tags: spec.tags.map((tag) => `@${tag.replace(/^@/, '')}`),
        status,
        duration: Math.round(test.results.reduce((sum, result) => sum + result.duration, 0)),
        retries: Math.max(0, test.results.length - 1),
        start: last.startTime ? Date.parse(last.startTime) - Date.parse(startedAt) : 0,
        error: stripAnsi(error).split('\n').slice(0, 12).join('\n'),
        failedStep: failedStep?.title ?? null,
        steps,
        journey: journeyOf(steps, status),
        annotations: test.annotations.map((a) => `${a.type}: ${a.description ?? ''}`),
        reportLink: `playwright/index.html#?q=${encodeURIComponent(`p:${test.projectName} "${spec.title}"`)}`,
    };
}

// Which pages of the shop a test reached, and where it broke.
function journeyOf(steps, status) {
    const pages = steps.filter((step) => step.page);
    if (!pages.length) return null;
    const journey = Object.fromEntries(JOURNEY.map((page) => [page, 'unvisited']));
    for (const step of pages) {
        if (journey[step.page] !== 'failed') journey[step.page] = step.failed ? 'failed' : 'passed';
    }
    if (status === 'failed' && !pages.some((step) => step.failed)) {
        journey[pages.at(-1).page] = 'failed';
    }
    return journey;
}

function count(list) {
    const totals = {
        total: list.length,
        passed: 0,
        failed: 0,
        flaky: 0,
        skipped: 0,
        'known-bug': 0,
    };
    for (const test of list) totals[test.status]++;
    totals.duration = list.reduce((sum, test) => sum + test.duration, 0);
    const ran = totals.total - totals.skipped;
    totals.passRate = ran ? Math.round(((ran - totals.failed) / ran) * 1000) / 10 : 100;
    return totals;
}

const totals = count(tests);
const projects = [...new Set(tests.map((test) => test.project))].map((name) => ({
    name,
    ...count(tests.filter((test) => test.project === name)),
}));
const runStatus = totals.failed ? 'failed' : 'passed';

// ---------------------------------------------------------------- history and runs

const readJson = (file, fallback) =>
    existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : fallback;
const thisRun = {
    number: runNumber,
    date: startedAt,
    branch,
    event: env.GITHUB_EVENT_NAME ?? 'local',
    status: runStatus,
    passed: totals.passed + totals['known-bug'],
    failed: totals.failed,
    flaky: totals.flaky,
    skipped: totals.skipped,
    total: totals.total,
    duration: Math.round(report.stats.duration),
    url: runUrl,
};
const keep = (list) =>
    [...list.filter((run) => run.number !== runNumber), thisRun].slice(-HISTORY_SIZE);
const history = readJson(join(args.previous, 'history.json'), []);
const newHistory = isDefaultBranch ? keep(history) : history;
const runs = keep(readJson(join(args.previous, 'runs.json'), []));

// ---------------------------------------------------------------- dashboard

const data = {
    run: {
        number: runNumber,
        status: runStatus,
        branch,
        sha: sha.slice(0, 7),
        commitUrl: sha && repository ? `${server}/${repository}/commit/${sha}` : '',
        actionsUrl: env.GITHUB_RUN_ID
            ? `${server}/${repository}/actions/runs/${env.GITHUB_RUN_ID}`
            : '',
        repoUrl: repository ? `${server}/${repository}` : '',
        repository,
        event: env.GITHUB_EVENT_NAME ?? 'local',
        startedAt,
        duration: Math.round(report.stats.duration),
        suite: env.SUITE || 'all',
        shop: env.SHOP || 'public',
        mockWeather: env.MOCK_WEATHER === 'true',
        // Locally the config draws the seed; the tests record it in an annotation.
        seed:
            env.FAKER_SEED ??
            tests
                .flatMap((test) => test.annotations)
                .find((a) => a.startsWith('faker seed'))
                ?.split('=')[1] ??
            '',
        playwright: report.config.version,
        isDefaultBranch,
    },
    totals,
    projects,
    tests,
    history: isDefaultBranch ? newHistory : [...history, { ...thisRun, current: true }],
    runs: [...runs].reverse(),
    journey: JOURNEY,
};

const here = dirname(fileURLToPath(import.meta.url));
const runDir = join(args.site, 'runs', String(runNumber));
mkdirSync(runDir, { recursive: true });
if (args['playwright-report'] && existsSync(args['playwright-report'])) {
    cpSync(args['playwright-report'], join(runDir, 'playwright'), { recursive: true });
}
// Only link the reports that exist: a local run has no Allure report.
data.reports = ['playwright', 'allure'].filter((name) => existsSync(join(runDir, name)));
const template = readFileSync(join(here, 'dashboard.html'), 'utf8');
writeFileSync(
    join(runDir, 'index.html'),
    // A function, not a string: a string replacement would treat "$&" in the data as a pattern.
    template.replace(/\/\*__DATA__\*\/\s*null/, () =>
        JSON.stringify(data).replace(/</g, '\\u003c'),
    ),
);
writeFileSync(join(args.site, 'history.json'), JSON.stringify(newHistory, null, 1));
writeFileSync(join(args.site, 'runs.json'), JSON.stringify(runs, null, 1));
if (isDefaultBranch || !existsSync(join(args.previous, 'index.html'))) {
    writeFileSync(
        join(args.site, 'index.html'),
        `<!doctype html><meta charset="utf-8"><title>Weather Shopper · test dashboard</title>` +
            `<meta http-equiv="refresh" content="0; url=runs/${runNumber}/">` +
            `<a href="runs/${runNumber}/">Latest run of main</a>`,
    );
}
console.log(`Dashboard: ${join(runDir, 'index.html')} (open it in a browser)`);

// ---------------------------------------------------------------- job summary

const icon = { passed: '✅', failed: '❌', flaky: '⚠️', skipped: '⏭️', 'known-bug': '🐞' };
const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`;
const mermaidText = (text) =>
    text
        .replace(/[:;#"`]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
const links = runUrl
    ? `[📊 Dashboard](${runUrl}) · [🎭 Playwright report](${runUrl}playwright/) · [📈 Allure report](${runUrl}allure/)`
    : '📦 Reports are in the **reports** artifact of this run';
const headline =
    runStatus === 'passed'
        ? `## ✅ All ${totals.total} tests passed${totals.flaky ? ` (${totals.flaky} flaky)` : ''}`
        : `## ❌ ${totals.failed} of ${totals.total} tests failed`;

const projectTable = [
    '| Browser | ✅ Passed | ❌ Failed | ⚠️ Flaky | 🐞 Known bug | ⏭️ Skipped | ⏱️ Time |',
    '| --- | ---: | ---: | ---: | ---: | ---: | ---: |',
    ...projects.map(
        (p) =>
            `| **${p.name}** | ${p.passed} | ${p.failed} | ${p.flaky} | ${p['known-bug']} | ${p.skipped} | ${seconds(p.duration)} |`,
    ),
];

const problems = tests.filter((test) => test.status === 'failed' || test.status === 'flaky');
const problemList = problems.map(
    (test) =>
        `<details><summary>${icon[test.status]} <b>${escapeHtml(test.title)}</b> · ${test.project}` +
        `${test.failedStep ? ` · failed at <i>${escapeHtml(test.failedStep)}</i>` : ''}</summary>\n\n` +
        '```\n' +
        (test.error || 'No error message') +
        '\n```\n' +
        (runUrl
            ? `\n[Open in the Playwright report, with trace and video](${runUrl}${test.reportLink})\n`
            : '') +
        '\n</details>',
);

const timeline = [
    '```mermaid',
    'gantt',
    '    title Timeline of the run',
    '    dateFormat x',
    '    axisFormat %M:%S',
    ...projects
        .filter((p) => p.name !== 'unit')
        .flatMap((p) => [
            `    section ${p.name}`,
            ...tests
                .filter((test) => test.project === p.name && test.status !== 'skipped')
                .map((test) => {
                    const tag = { failed: 'crit, ', flaky: 'active, ' }[test.status] ?? 'done, ';
                    const start = Math.max(0, test.start);
                    return `    ${mermaidText(test.title).slice(0, 60)} :${tag}${start}, ${start + Math.max(test.duration, 50)}`;
                }),
        ]),
    '```',
];

const slowest = tests
    .filter((test) => test.project !== 'unit')
    .sort((a, b) => b.duration - a.duration)
    .slice(0, 5)
    .map(
        (test, i) =>
            `| ${i + 1} | ${escapeHtml(test.title)} | ${test.project} | ${seconds(test.duration)} |`,
    );

const summary = [
    headline,
    '',
    links,
    '',
    '```mermaid',
    'pie showData title Results',
    ...Object.entries({
        Passed: totals.passed,
        Failed: totals.failed,
        Flaky: totals.flaky,
        'Known bug': totals['known-bug'],
        Skipped: totals.skipped,
    })
        .filter(([, n]) => n > 0)
        .map(([label, n]) => `    "${label}" : ${n}`),
    '```',
    '',
    ...projectTable,
    '',
    ...(problems.length ? ['### Failed and flaky tests', '', ...problemList, ''] : []),
    '### ⏱️ Slowest browser tests',
    '',
    '| # | Test | Browser | Time |',
    '| ---: | --- | --- | ---: |',
    ...slowest,
    '',
    ...timeline,
    '',
].join('\n');

if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, summary);
else writeFileSync(join(args.site, 'summary.md'), summary);

// ---------------------------------------------------------------- pull request comment

const comment = [
    `<!-- test-results -->`,
    `### ${runStatus === 'passed' ? '✅' : '❌'} Test results · run #${runNumber}`,
    '',
    ...projectTable,
    '',
    ...(problems.length
        ? [
              '**Needs a look:**',
              ...problems.map(
                  (test) =>
                      `- ${icon[test.status]} \`${test.project}\` ${test.title}${test.failedStep ? ` — at _${test.failedStep}_` : ''}`,
              ),
              '',
          ]
        : []),
    links + (data.run.actionsUrl ? ` · [⚙️ Workflow run](${data.run.actionsUrl})` : ''),
    '',
    `<sub>Commit ${data.run.sha || 'local'} · Playwright ${data.run.playwright} · faker seed ${data.run.seed || 'random'}</sub>`,
].join('\n');
writeFileSync('pr-comment.md', comment);

// ---------------------------------------------------------------- helpers

function stripAnsi(text) {
    // eslint-disable-next-line no-control-regex
    return text.replace(/\u001b\[[0-9;]*m/g, '');
}

function escapeHtml(text) {
    return text.replace(
        /[&<>"]/g,
        (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c],
    );
}
