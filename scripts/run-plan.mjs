#!/usr/bin/env node
// Writes the run plan into the GitHub job summary before any browser starts: what this run
// will test, where and how. The list of tests comes from `playwright test --list`, so the plan
// can never go out of date.
//
// Usage: npx playwright test --list --reporter=json [filters] > plan.json
//        node scripts/run-plan.mjs plan.json

import { appendFileSync, readFileSync } from 'node:fs';

const env = process.env;
const list = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const browsers = JSON.parse(env.BROWSERS ?? '["chromium","firefox","webkit"]');

const tests = [];
const walk = (suite, file) => {
    for (const spec of suite.specs ?? []) {
        for (const test of spec.tests)
            tests.push({ file, title: spec.title, tags: spec.tags, project: test.projectName });
    }
    for (const child of suite.suites ?? []) walk(child, file);
};
for (const suite of list.suites) walk(suite, suite.file);

const clean = (text) =>
    text
        .replace(/[()[\]{}:;#"`]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
const suiteLabel = {
    all: 'Full regression: every test',
    e2e: 'End-to-end flow (@e2e)',
    regression: 'Regression checks (@regression)',
    a11y: 'Accessibility scans, WCAG 2.2 AA (@a11y)',
};

const lines = [
    `## 📋 Run plan · run #${env.GITHUB_RUN_NUMBER ?? 'local'}`,
    '',
    '| Setting | Value |',
    '| --- | --- |',
    `| 🧪 Suite | ${suiteLabel[env.SUITE || 'all']} |`,
    `| 🌐 Browsers | ${browsers.join(', ')} (one job each, in parallel) |`,
    `| 🏪 Shop | ${env.SHOP === 'container' ? 'Local container built from the shop source, `http://localhost:6464`' : `Public site, ${env.BASE_URL}`} |`,
    `| 🌡️ Weather | ${env.MOCK_WEATHER === 'true' ? 'Mocked: each scenario gets the temperature it needs' : 'Live: the tests reload until the weather calls for their shop'} |`,
    `| 🔁 Retries | ${env.RETRIES} |`,
    `| 🎲 Faker seed | \`${env.FAKER_SEED}\` (rerun with this seed to get the same test data) |`,
    `| 🎭 Playwright | ${list.config.version} |`,
    `| 🧮 Tests | ${tests.length} in ${new Set(tests.map((t) => t.project)).size} projects |`,
    '',
    '### The pipeline of this run',
    '',
    '```mermaid',
    'flowchart LR',
    '    quality["🧹 Quality gate<br>types · lint · format · unit tests"]',
    ...browsers.map((b) => `    quality --> ${b}["🧪 ${b}"]`),
    ...browsers.map((b) => `    ${b} --> report["📊 Report<br>merge · Allure · dashboard"]`),
    '    report --> pages["🌍 GitHub Pages"]',
    '    report --> comment["💬 PR comment"]',
    '    classDef job fill:#1e293b,stroke:#38bdf8,color:#e2e8f0',
    `    class quality,report,pages,comment,${browsers.join(',')} job`,
    '```',
    '',
    '### What will run',
    '',
    '```mermaid',
    'mindmap',
    `  root((${tests.length} tests))`,
];
for (const project of [...new Set(tests.map((t) => t.project))]) {
    lines.push(`    ${project}`);
    const ofProject = tests.filter((t) => t.project === project);
    for (const file of [...new Set(ofProject.map((t) => t.file))]) {
        lines.push(`      ${clean(file)}`);
        // Unit tests are many and tiny: one line per file says enough.
        if (project === 'unit') {
            lines.push(`        ${ofProject.filter((t) => t.file === file).length} checks`);
            continue;
        }
        for (const test of ofProject.filter((t) => t.file === file))
            lines.push(`        ${clean(test.title)}`);
    }
}
lines.push('```', '');

const summary = lines.join('\n');
if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, summary);
else console.log(summary);
