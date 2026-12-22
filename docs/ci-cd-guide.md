# CI/CD from scratch

This guide builds the pipeline of this project from an empty file, one block at a time. Each
step works on its own, so you can stop at any step and still have a useful pipeline. At the end,
the walkthrough explains every part of the real [ci.yml](../.github/workflows/ci.yml).

- [Step 1 · The smallest pipeline that runs tests](#step-1--the-smallest-pipeline-that-runs-tests)
- [Step 2 · Keep the evidence](#step-2--keep-the-evidence)
- [Step 3 · A quality gate before the slow part](#step-3--a-quality-gate-before-the-slow-part)
- [Step 4 · Browsers in parallel with a matrix](#step-4--browsers-in-parallel-with-a-matrix)
- [Step 5 · One report for the whole run](#step-5--one-report-for-the-whole-run)
- [Step 6 · Run only when it is useful](#step-6--run-only-when-it-is-useful)
- [Step 7 · A form for manual runs](#step-7--a-form-for-manual-runs)
- [Step 8 · Publish, summarize, comment](#step-8--publish-summarize-comment)
- [Investigating a failed run](#investigating-a-failed-run)
- [Secrets and environment variables](#secrets-and-environment-variables)
- [Checklist for your own repository](#checklist-for-your-own-repository)

## How GitHub Actions thinks

A **workflow** is a YAML file in `.github/workflows/`. GitHub reads it on every event in the
repository. When the event matches the `on:` block, GitHub starts the workflow's **jobs**. Every
job gets a **fresh virtual machine** (the runner) with nothing on it but an OS and common tools,
runs its **steps** in order, and is thrown away. So:

- Nothing is shared between jobs unless you pass it on: as an **artifact** (files) or an
  **output** (a short string).
- Jobs run **in parallel** unless one says `needs:` another.
- A step is either a shell command (`run:`) or a reusable **action** (`uses:`), like
  `actions/checkout`, which someone else wrote and published.

## Step 1 · The smallest pipeline that runs tests

Create `.github/workflows/ci.yml`:

```yaml
name: CI

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7 # the runner starts empty: get the code
      - uses: actions/setup-node@v7 # install Node.js
        with:
          node-version-file: .nvmrc # the same version as on your laptop
          cache: npm # reuse downloaded packages between runs
      - run: npm ci # exact versions from package-lock.json
      - run: npx playwright install --with-deps # browsers and their Linux libraries
      - run: npx playwright test
```

Push it. Open the **Actions** tab: the run appears, and the commit gets a ✅ or ❌.

**Why `npm ci` and not `npm install`?** `npm ci` installs exactly what the lock file says and
fails if `package.json` and the lock file disagree. `npm install` may quietly pick newer versions,
so CI would test something different from what you tested.

**Why `--with-deps`?** Browsers need system libraries (fonts, codecs) that a bare Ubuntu does not
have. The flag installs them with `apt`.

## Step 2 · Keep the evidence

When a test fails on CI, you need its report, and the runner is deleted after the job. Upload it:

```yaml
- run: npx playwright test
- uses: actions/upload-artifact@v7
  if: ${{ !cancelled() }} # also, and especially, when the tests failed
  with:
    name: playwright-report
    path: playwright-report/
    retention-days: 14
```

Without `if: ${{ !cancelled() }}`, a step runs only when every step before it succeeded, so the
report would be uploaded only when nobody needs it.

## Step 3 · A quality gate before the slow part

Type errors and lint errors are found in seconds. Browser tests take minutes. Check the fast
things first, in their own job, and let the tests wait for it:

```yaml
jobs:
  quality:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with: { node-version-file: .nvmrc, cache: npm }
      - run: npm ci
      - run: npm run typecheck
      - run: npm run lint
      - run: npm run format:check
      - run: npx playwright test --project=unit # rules without a browser

  test:
    needs: quality # starts only if quality passed
    runs-on: ubuntu-latest
    steps: ... # as in step 1
```

## Step 4 · Browsers in parallel with a matrix

One job that runs three browsers one after the other is slow, and its single report mixes them.
A **matrix** copies the job once per value:

```yaml
test:
  needs: quality
  runs-on: ubuntu-latest
  strategy:
    fail-fast: false # a WebKit failure must not cancel Chromium
    matrix:
      browser: [chromium, firefox, webkit]
  name: test · ${{ matrix.browser }}
  steps:
    - uses: actions/checkout@v7
    - uses: actions/setup-node@v7
      with: { node-version-file: .nvmrc, cache: npm }
    - run: npm ci
    - run: npx playwright install --with-deps ${{ matrix.browser }} # only this browser
    - run: npx playwright test --project=${{ matrix.browser }}
```

The default `fail-fast: true` cancels every other job when one fails. For tests that is the
opposite of what you want: you want to know whether the failure is in one browser or in all.

## Step 5 · One report for the whole run

Three jobs now make three reports. Playwright can merge them if each job writes a **blob
report** (raw results) instead of HTML. In `playwright.config.ts`:

```ts
reporter: process.env.GITHUB_ACTIONS
    ? [['github'], ['blob', { fileName: `report-${process.env.BLOB_NAME}.zip` }]]
    : [['html']],
```

The `github` reporter turns failures into annotations on the run page. Each job uploads its blob,
named after the browser so they do not overwrite each other:

```yaml
env:
  BLOB_NAME: ${{ matrix.browser }}
steps:
  # ...
  - uses: actions/upload-artifact@v7
    if: ${{ !cancelled() }}
    with:
      name: blob-report-${{ matrix.browser }}
      path: blob-report/
      retention-days: 1 # only needed until the report job has merged them
```

A last job downloads all of them and merges:

```yaml
report:
  needs: test
  if: ${{ !cancelled() }} # also after failed tests
  runs-on: ubuntu-latest
  steps:
    - uses: actions/checkout@v7
    - uses: actions/setup-node@v7
      with: { node-version-file: .nvmrc, cache: npm }
    - run: npm ci
    - uses: actions/download-artifact@v8
      with:
        pattern: blob-report-*
        path: all-blob-reports
        merge-multiple: true
    - run: npx playwright merge-reports --reporter html all-blob-reports
    - uses: actions/upload-artifact@v7
      with: { name: report, path: playwright-report/ }
```

## Step 6 · Run only when it is useful

Every run costs time and, on private repositories, money. Three settings avoid waste:

```yaml
on:
  push:
    branches: [main]
    paths-ignore: ['**.md', 'docs/**'] # documentation cannot break a test
  pull_request:
    branches: [main]
    paths-ignore: ['**.md', 'docs/**']

concurrency:
  group: ci-${{ github.event.pull_request.number || github.ref }}
  cancel-in-progress: ${{ github.event_name == 'pull_request' }}

jobs:
  test:
    timeout-minutes: 30 # a hung job stops after 30 minutes, not 6 hours
```

- **`paths-ignore`**: a typo fix in the README does not start 3 browser jobs.
- **`concurrency`**: you push twice to a pull request within a minute; the first run is outdated,
  so it is cancelled. Runs on `main` are not cancelled: each commit there deserves its result.
- **`timeout-minutes`**: the default is 360 minutes.

One run that is not caused by a commit is still useful: the site under test can change on its
own. A **schedule** catches that:

```yaml
schedule:
  - cron: '0 6 * * 1-5' # 06:00 UTC, Monday to Friday
```

## Step 7 · A form for manual runs

`workflow_dispatch` adds a **Run workflow** button with a form. The inputs become variables:

```yaml
on:
  workflow_dispatch:
    inputs:
      browser:
        type: choice
        options: [all, chromium, firefox, webkit]
        default: all
      mock_weather:
        type: boolean
        default: false

env:
  # Push and pull request runs have no inputs: fall back to the defaults.
  MOCK_WEATHER: ${{ inputs.mock_weather && 'true' || 'false' }}
```

The tests read `MOCK_WEATHER` from the environment, the same way they read it from `.env`
locally. The pipeline does not need its own way of configuring the tests.

To let the form choose the matrix, compute the list once and pass it on as a job **output**:

```yaml
env:
  BROWSERS: ${{ (!inputs.browser || inputs.browser == 'all') && '["chromium","firefox","webkit"]' || format('["{0}"]', inputs.browser) }}

jobs:
  quality:
    outputs:
      browsers: ${{ steps.browsers.outputs.list }}
    steps:
      - id: browsers
        run: echo "list=$BROWSERS" >> "$GITHUB_OUTPUT"
  test:
    needs: quality
    strategy:
      matrix:
        browser: ${{ fromJSON(needs.quality.outputs.browsers) }}
```

(`env` is not available inside `strategy`, which is why the list goes through an output.)

## Step 8 · Publish, summarize, comment

The last layer makes results visible without downloading anything.

**Job summary.** Anything appended to the file `$GITHUB_STEP_SUMMARY` appears on the run page,
rendered as Markdown, Mermaid diagrams included:

````yaml
- run: |
    echo "## ✅ All tests passed" >> "$GITHUB_STEP_SUMMARY"
    echo '```mermaid' >> "$GITHUB_STEP_SUMMARY"
    echo 'pie title Results' >> "$GITHUB_STEP_SUMMARY"
    echo '  "Passed" : 41' >> "$GITHUB_STEP_SUMMARY"
    echo '```' >> "$GITHUB_STEP_SUMMARY"
````

This project writes two summaries with scripts instead of `echo`:
[run-plan.mjs](../scripts/run-plan.mjs) before the tests and
[build-dashboard.mjs](../scripts/build-dashboard.mjs) after them.

**GitHub Pages.** The report job copies the existing `gh-pages` branch, adds the new run under
`runs/<run number>/`, and pushes it back with
[peaceiris/actions-gh-pages](https://github.com/peaceiris/actions-gh-pages). That needs write
access, granted to this one job only:

```yaml
report:
  permissions:
    contents: write # push gh-pages
    pull-requests: write # the comment
```

**Pull request comment.** [sticky-pull-request-comment](https://github.com/marocchino/sticky-pull-request-comment)
updates one comment per pull request instead of adding a new one on every push.

## Walkthrough of the real ci.yml

| Block                             | What it does                                                        | Why                                                              |
| --------------------------------- | ------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `on:`                             | push and pull request into `main`, weekday schedule, manual form    | see steps 1, 6, 7                                                |
| `run-name:`                       | names manual runs after their inputs                                | the list of runs shows how each ran                              |
| `permissions: contents: read`     | read-only token by default                                          | least privilege; a compromised step cannot push                  |
| `concurrency:`                    | cancels outdated pull request runs                                  | step 6                                                           |
| `env:`                            | turns the form into the variables the tests read                    | step 7; one place for every setting                              |
| `quality` job                     | run plan, types, lint, formatting, unit tests                       | step 3; uploads the unit results for the merged report           |
| `test` job                        | matrix of browsers, optional shop container, blob and Allure upload | steps 4, 5                                                       |
| `Start the shop container`        | `docker compose up -d --wait shop`                                  | the same command as locally; `--wait` waits for the health check |
| `report` job                      | merge, Allure, dashboard, artifact, Pages, comment                  | steps 5, 8                                                       |
| `Decide where the reports go`     | publishes only with a writable token                                | fork and Dependabot pull requests get a read-only one            |
| `force_orphan: true`              | `gh-pages` keeps one commit                                         | the repository does not grow with every report                   |
| job-level `concurrency: gh-pages` | publishing runs wait for each other                                 | two runs pushing at once would overwrite each other              |

## Investigating a failed run

1. **Read the summary first.** The Report job's summary lists every failed test with its error
   and the step it failed at. Often the message says enough, e.g. _"The shop declined the
   payment. It declines 5% of payments at random, by design."_
2. **Open the test in the Playwright report** (the link under each failure). The **trace** shows
   every action with a screenshot before and after, the console and the network. Look at the
   last action before the error.
3. **Classify the failure.**

   | Signal                                | Probably                   | Next step                                         |
   | ------------------------------------- | -------------------------- | ------------------------------------------------- |
   | Message names the shop's randomness   | the shop, by design        | rerun; if it repeats, investigate                 |
   | Fails in one browser only             | browser-specific behaviour | run that project locally, or in Docker for WebKit |
   | Timeout on the first page, every test | the public shop is down    | rerun with `shop: container`                      |
   | Fails after a change to the tests     | the change                 | reproduce locally with the same seed              |

4. **Reproduce locally with the same data.** The run plan shows the faker seed:

   ```bash
   FAKER_SEED=<seed from the run plan> npx playwright test --project=<browser> -g "<test title>"
   ```

5. **Rerun on CI with the same settings**: **Run workflow**, same browser, same seed. Or use
   **Re-run failed jobs** on the run page.
6. **Write it down.** A failure that is not explained yet gets an issue from the **Failed test
   run** form; a shop bug gets the **Bug in the shop** form.

## Secrets and environment variables

| Kind                 | Where it lives                               | How the workflow reads it     | Visible in logs?             |
| -------------------- | -------------------------------------------- | ----------------------------- | ---------------------------- |
| Setting (not secret) | `env:` in the workflow, `.env` locally       | `$NAME`                       | yes                          |
| Repository variable  | Settings → Secrets and variables → Variables | `${{ vars.NAME }}`            | yes                          |
| Secret               | Settings → Secrets and variables → Secrets   | `${{ secrets.NAME }}`         | masked as `***`              |
| `GITHUB_TOKEN`       | created by GitHub for each run               | `${{ secrets.GITHUB_TOKEN }}` | masked; expires with the run |

Rules: a secret never goes into code, `.env.example`, a commit message or an artifact. Pass it to
the one step that needs it, through `env:` on that step. Workflows triggered by pull requests from
forks do not receive secrets at all.

This project needs no secret of its own.

## Checklist for your own repository

- [ ] `npm ci`, a lock file and a pinned test framework version
- [ ] A fast quality gate the slow jobs `need`
- [ ] One job per browser, `fail-fast: false`
- [ ] Reports uploaded with `if: ${{ !cancelled() }}`
- [ ] Merged report, kept as an artifact with a retention period
- [ ] `concurrency`, `paths-ignore` and `timeout-minutes`
- [ ] `permissions: contents: read` at the top, more only where needed
- [ ] A summary that a reviewer can read without downloading anything
- [ ] Branch protection that requires the checks
