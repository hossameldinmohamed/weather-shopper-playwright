# Weather Shopper · Playwright test automation

[![CI](https://github.com/hossameldinmohamed/weather-shopper-playwright/actions/workflows/ci.yml/badge.svg)](https://github.com/hossameldinmohamed/weather-shopper-playwright/actions/workflows/ci.yml)
[![Test dashboard](https://img.shields.io/badge/test%20dashboard-live-38bdf8?logo=githubpages&logoColor=white)](https://hossameldinmohamed.github.io/weather-shopper-playwright/)
[![Playwright](https://img.shields.io/badge/Playwright-1.66-2EAD33?logo=playwright&logoColor=white)](https://playwright.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Docker](https://img.shields.io/badge/Docker-ready-2496ED?logo=docker&logoColor=white)](#run-it-in-docker)
[![Accessibility](https://img.shields.io/badge/a11y-WCAG%202.2%20AA%20·%20axe--core-7c3aed)](#accessibility-checks-with-axe-core)
[![Allure report](https://img.shields.io/badge/Allure-report-ff6c37)](https://hossameldinmohamed.github.io/weather-shopper-playwright/)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

End-to-end test automation for [Weather Shopper](https://weathershopper.pythonanywhere.com), a
demo shop made for practising test automation. The tests let the weather pick a shop, buy the
two cheapest products the shop asks for, and pay with a Stripe test card, in Chromium, Firefox
and WebKit on desktop and phone screens. An axe-core suite scans every page against WCAG 2.2 AA.
Every run on GitHub Actions publishes an animated
dashboard, a Playwright report and an Allure report.

This README is also a **learning guide**. It explains not only what the project does but why
each part exists, so you can build a similar project yourself.

| The customer journey, as the e2e test drives it                    | The dashboard every CI run publishes                      |
| ------------------------------------------------------------------ | --------------------------------------------------------- |
| ![The e2e test buying moisturizers](docs/images/purchase-flow.gif) | ![The animated test dashboard](docs/images/dashboard.gif) |

<sub>Recorded from a real run: weather → cheapest products → cart → Stripe test card → payment
success. Rebuild the GIFs with the steps in [Recording the README GIFs](#recording-the-readme-gifs).</sub>

## Contents

- [A. Introduction](#a-introduction)
- [B. Project architecture](#b-project-architecture)
- [C. Technical concepts](#c-technical-concepts)
- [D. Running everything locally](#d-running-everything-locally)
- [E. Understanding the CI/CD pipeline](#e-understanding-the-cicd-pipeline)
- [F. A real-world workflow example](#f-a-real-world-workflow-example)
- [G. Best practices, limitations and next steps](#g-best-practices-limitations-and-next-steps)
- [Known behaviour of the shop](#known-behaviour-of-the-shop)
- [Troubleshooting](#troubleshooting)

More documentation: [CI/CD from scratch](docs/ci-cd-guide.md) ·
[Design decisions](docs/decisions.md) · [Build checklist](docs/CHECKLIST.md) ·
[Contributing](CONTRIBUTING.md)

---

## A. Introduction

### What is this project?

A complete test automation project for a small online shop. The shop's task is written in the
"i" tooltips on its pages:

| Temperature | Shop         | First product          | Second product           |
| ----------- | ------------ | ---------------------- | ------------------------ |
| below 19 °C | Moisturizers | cheapest with **Aloe** | cheapest with **Almond** |
| above 34 °C | Sunscreens   | cheapest **SPF-50**    | cheapest **SPF-30**      |

Then: check the cart, pay with a [Stripe test card](https://docs.stripe.com/testing#cards), and
check that the payment succeeded.

### What problem does it solve?

Clicking through a shop by hand after every change is slow, boring and easy to get wrong.
Automated tests do it in about a minute, in three browsers at once, on every change, and they
say precisely what broke. The shop also has traps a manual tester easily misses: a random
temperature, six random products out of nine, a payment form that behaves differently on a
phone, and payments that fail on purpose 5% of the time.

### What does it use?

| Tool                                                           | Role                                                                  |
| -------------------------------------------------------------- | --------------------------------------------------------------------- |
| [Playwright](https://playwright.dev)                           | Drives the browsers, runs the tests, records traces and videos        |
| [TypeScript](https://www.typescriptlang.org)                   | Types catch mistakes before a test runs                               |
| [Faker](https://fakerjs.dev)                                   | Random but reproducible test data: emails, ZIP codes, cards           |
| [ESLint](https://eslint.org) + [Prettier](https://prettier.io) | Code rules and consistent formatting                                  |
| [Docker](https://www.docker.com)                               | The same environment on every machine; the shop itself in a container |
| [GitHub Actions](https://docs.github.com/actions)              | Runs everything on every change                                       |
| [Allure](https://allurereport.org)                             | A second report with history and trends                               |
| [GitHub Pages](https://pages.github.com)                       | Hosts the dashboard and the reports of every run                      |

### What will you learn from it?

- How to structure an automation project so that it stays readable as it grows.
- The Page Object Model, fixtures, data-driven tests and test tags.
- How to test something random without making the tests random.
- How a CI pipeline is built, step by step, and how to read its results.
- How to report results so that a failure explains itself.

### Why is it useful in a professional setting?

Writing a test that passes once is the easy part. Companies need tests that keep passing for the
right reasons, fail with a clear message for the wrong ones, run without anyone pressing a
button, and show their results where the team already looks. That is what most of this project
is about.

---

## B. Project architecture

### Folder structure

```text
weather-shopper-playwright/
├── .github/
│   ├── workflows/ci.yml          # the CI/CD pipeline
│   ├── dependabot.yml            # weekly dependency update pull requests
│   ├── ISSUE_TEMPLATE/           # forms for bugs and failed runs
│   └── pull_request_template.md  # checklist for every pull request
├── docker/shop/Dockerfile        # the shop, built from its open-source code
├── docs/                         # guides, decisions, checklist, images
├── scripts/
│   ├── run-plan.mjs              # "what will this run test?" in the job summary
│   ├── build-dashboard.mjs       # results → dashboard, job summary, PR comment
│   └── dashboard.html            # the animated dashboard template
├── src/
│   ├── data/                     # business rules, Stripe test cards, a11y baseline
│   ├── fixtures/test.ts          # test data and the weather mock, injected into tests
│   ├── pages/                    # page objects: one class per page
│   └── utils/products.ts         # price parsing and product choice (pure functions)
├── tests/
│   ├── a11y/                     # axe-core scan of every page        @a11y
│   ├── e2e/                      # the full customer journey          @e2e
│   ├── regression/               # checks around the journey          @regression
│   └── unit/                     # the rules, without a browser       @unit
├── allurerc.mjs                  # Allure report settings
├── docker-compose.yml            # shop + tests with one command
├── Dockerfile                    # the test suite in a container
├── eslint.config.mjs             # code rules, including test-specific ones
├── playwright.config.ts          # browsers, retries, reports, timeouts
└── package.json                  # dependencies and npm scripts
```

### Why it is organized this way

The code is split by **what changes for which reason**:

- `src/data/` changes when the **business** changes (a new shop, a new product rule).
- `src/pages/` changes when the **web page** changes (a new button, a new layout).
- `tests/` changes when **what we check** changes.
- `src/fixtures/` holds what many tests share (test data, the weather mock).

So a redesign of the cart page touches one file, `src/pages/cart.page.ts`, and no test.

### How the parts talk to each other

```mermaid
flowchart LR
    subgraph tests["tests/ · decide what is right"]
        e2e["e2e/purchase.spec.ts"]
        reg["regression/*.spec.ts"]
        unit["unit/shopping-logic.spec.ts"]
    end
    subgraph src["src/ · know how the shop works"]
        fixtures["fixtures/test.ts<br>paymentDetails · weather"]
        rules["data/shopping-rules.ts<br>data/cards.ts"]
        utils["utils/products.ts<br>parsePrice · cheapestMatching"]
        pages["pages/<br>Home → ProductList → Cart → Stripe → Confirmation"]
    end
    subgraph outside["outside our code"]
        shop["Weather Shopper<br>public site or container"]
        stripe["Stripe Checkout<br>iframe on desktop, popup on phone"]
    end
    e2e & reg --> fixtures & pages
    e2e --> rules & utils
    unit --> rules & utils
    pages --> utils
    pages --> shop & stripe
    fixtures -. "pins the temperature" .-> shop
```

Each page object returns the next one, so the code reads like the customer's path:
`home.openShop()` returns the product list, `shop.openCart()` returns the cart,
`cart.payWithCard()` returns the Stripe form, `stripe.waitForConfirmation()` returns the
confirmation page.

### From `npm test` to a report

```mermaid
sequenceDiagram
    participant You
    participant Runner as Playwright runner
    participant Fixture as Fixtures
    participant Test
    participant Page as Page objects
    participant Browser
    You->>Runner: npm test
    Runner->>Runner: read playwright.config.ts, pick a faker seed
    loop every test × every browser (in parallel)
        Runner->>Fixture: build paymentDetails and weather for this test
        Runner->>Test: run it with a fresh browser context
        Test->>Page: home.open(), shop.readProducts(), …
        Page->>Browser: click, type, read
        Browser-->>Page: page content
        Page-->>Test: values (temperature, products, total)
        Test->>Test: expect(value, "message").toBe(…)
    end
    Runner->>You: list in the terminal, HTML report, results.json
```

---

## C. Technical concepts

Each concept below says what it is, why it is here, and what else could have been used.

### Playwright

**What:** a library that drives real browsers, plus a test runner.
**Why:** it waits for elements by itself (no `sleep`), runs Chromium, Firefox and WebKit from one
API, handles iframes and popups, and records a trace of every failed test.
**Alternatives:** Selenium WebDriver needs explicit waits and separate drivers; Cypress cannot
drive a popup window, which Stripe's phone form is.

### TypeScript in strict mode

**What:** JavaScript with types, checked by `npm run typecheck`.
**Why:** a typo in a property name, or a missing `await`, is caught before the test runs.
**Alternative:** plain JavaScript; fine for small scripts, costly as a suite grows.

### Page Object Model

**What:** one class per page, holding its locators and the actions a user can take there.

```ts
const shop = await home.openShop(rule);
const products = await shop.readProducts(); // [{ name: 'Akiba Amazing SPF-50', price: 222 }, …]
await shop.addToCart(cheapest);
```

**Why:** when the page changes, one class changes, not every test.
**Rule in this project:** page objects **act and read, they never assert**. The test decides
what is right. ESLint enforces it: importing `expect` in `src/pages/` is an error. That keeps
every check, and its message, visible in the test.
**Alternative:** a base page class with shared helpers. Not used: the pages share almost nothing,
and inheritance would only hide where a method comes from.

### Locators by role and text

**What:** `getByRole('button', { name: 'Add' })` instead of `locator('.btn-primary')`.
**Why:** that is how a user finds the element, and it survives a redesign. The three places
that use CSS or ids (the temperature, a product card, the Stripe fields) carry an
`eslint-disable` comment that says why the page offers nothing better.

### Fixtures

**What:** Playwright's dependency injection. A test asks for `paymentDetails` or `weather` by
name and gets them ready-made (see [src/fixtures/test.ts](src/fixtures/test.ts)).
**Why:** setup lives in one place, and a test only declares what it needs.
**Alternative:** `beforeEach` hooks. They run for every test whether it needs them or not.

### Data-driven tests

**What:** the e2e test is written once and runs for every entry in
[`SHOPPING_RULES`](src/data/shopping-rules.ts).
**Why:** both shops follow the same steps with different data. A third shop would be a third
entry, not a third test.

### Tags and suites

Every test has a tag: `@e2e` (the customer journey), `@regression` (checks around it),
`@a11y` (accessibility scans) or `@unit` (rules without a browser). `npm run test:e2e` runs one suite, CI can pick one in its form.

### Handling randomness: seeds and mocks

The shop is random on purpose. The project handles each kind differently:

| Randomness                   | How the tests handle it                                                  | Why                                                             |
| ---------------------------- | ------------------------------------------------------------------------ | --------------------------------------------------------------- |
| Temperature                  | Reload until it calls for the shop; or `MOCK_WEATHER=true` pins it       | Both are real user behaviour; the mock makes runs identical     |
| Test data (email, card, ZIP) | Faker with a **seed** printed in every report                            | Random data finds more bugs; the seed replays a failure exactly |
| 6 of 9 products              | Fail with a message listing what the shop showed                         | Hiding it would hide a real gap in the offer                    |
| 5% declined payments         | Fail with a message that names it; CI retries once and reports **flaky** | Visible, never silently ignored                                 |

### Unit tests next to e2e tests

[tests/unit/shopping-logic.spec.ts](tests/unit/shopping-logic.spec.ts) checks the rules with
boundary values (18, 19, 34, 35 °C) and every price format the shop uses, in milliseconds.
When a rule is wrong, it fails here with a clear message, before any browser starts.

### Accessibility checks with axe-core

**What:** [tests/a11y/accessibility.spec.ts](tests/a11y/accessibility.spec.ts) opens every page a
customer passes (home, both shops, a cart with a product in it) and scans it with
[axe-core](https://github.com/dequelabs/axe-core) against WCAG 2.0, 2.1 and 2.2, levels A and AA.
**Why:** a shop that a screen-reader user cannot use is broken too, and laws such as the European
Accessibility Act point to WCAG AA. A rule engine cannot replace a manual check, but it finds the
mechanical problems (missing alt text, contrast, labels) in milliseconds, on every run.

The shop has accessibility bugs of its own: product images without alt text, text with too little
contrast, no `lang` on the page, a list built wrong. They are listed per page in
[`ACCESSIBILITY_BASELINE`](src/data/accessibility-baseline.ts), and the test fails when that list
stops being true:

| The scan finds                  | The test  | What to do                                           |
| ------------------------------- | --------- | ---------------------------------------------------- |
| exactly the known violations    | passes    | nothing                                              |
| a violation that is not listed  | **fails** | the shop got worse: fix it, or list it with a reason |
| a listed violation that is gone | **fails** | the shop got better: remove it from the list         |

Every scan attaches its full axe-core result as `axe-results.json`, and every violation becomes an
annotation (`a11y · serious`, `a11y · critical`) in the Playwright and Allure reports.

### Known bugs with `test.fail()`

The shop counts a product added twice as two items but keeps it once in the cart. The test that
shows it is marked `test.fail()`: it passes while the bug exists and turns red the day the bug is
fixed, so the team notices and updates it. It is shown as **known bug** in the dashboard.

### Traces, screenshots and videos

On a failure Playwright keeps a **trace** (every action, network call and DOM snapshot), a
full-page screenshot and a video. The HTML report opens them with one click.

### Docker

**What:** a container with the exact OS, browsers and libraries the tests need.
**Why:** "works on my machine" stops being a problem. It is also how WebKit runs on a Mac whose
macOS is too old for Playwright's WebKit build.
The shop itself also runs in a container ([docker/shop/Dockerfile](docker/shop/Dockerfile)),
built from its open-source code at a fixed commit, so the tests do not depend on the public site
being up.

---

## D. Running everything locally

### 1. Prerequisites

| Tool                                                      | Version                                    | Check           |
| --------------------------------------------------------- | ------------------------------------------ | --------------- |
| [Node.js](https://nodejs.org)                             | 20 or newer (22 recommended, see `.nvmrc`) | `node -v`       |
| npm                                                       | comes with Node.js                         | `npm -v`        |
| [Git](https://git-scm.com)                                | any recent                                 | `git --version` |
| [Docker](https://www.docker.com/products/docker-desktop/) | optional, for containers                   | `docker -v`     |

### 2. Clone the repository

```bash
git clone https://github.com/hossameldinmohamed/weather-shopper-playwright.git
cd weather-shopper-playwright
```

### 3. Install dependencies and browsers

```bash
npm ci                       # exactly the versions in package-lock.json
npx playwright install       # Chromium, Firefox and WebKit for this Playwright version
```

On Linux, add the system libraries the browsers need: `npx playwright install --with-deps`.

### 4. Configure (optional)

Every setting has a default, so this step is optional:

```bash
cp .env.example .env
```

| Variable       | What it does                                    | Default                                     |
| -------------- | ----------------------------------------------- | ------------------------------------------- |
| `BASE_URL`     | The shop under test                             | `https://weathershopper.pythonanywhere.com` |
| `MOCK_WEATHER` | `true` pins the temperature each scenario needs | `false`                                     |
| `FAKER_SEED`   | Replays the test data of an earlier run         | a new random seed                           |

`.env` is in `.gitignore`: it never reaches the repository. Variables set in the shell win over
`.env`, e.g. `MOCK_WEATHER=true npm test`.

### 5. Run the tests

```bash
npm test                     # everything: unit + 3 browsers
npm run test:e2e             # only the customer journey (@e2e)
npm run test:regression      # only the regression checks
npm run test:a11y            # only the accessibility scans (@a11y)
npm run test:unit            # only the rules, no browser, under a second
npm run test:chromium        # unit tests + Chromium only
```

### 6. Run one test, or watch it

```bash
npx playwright test tests/e2e/purchase.spec.ts --project=chromium   # one file, one browser
npx playwright test -g "sunscreens"                                 # tests whose title matches
npm run test:headed                                                 # watch Chromium click
npm run test:ui                                                     # Playwright's UI mode
```

### 7. Reports

```bash
npm run report               # the Playwright HTML report of the last run
npm run dashboard            # build the animated dashboard of the last run
```

`npm run dashboard` prints the path of the page, `site/runs/local/index.html`: open it in a
browser. To replay a run's data, copy its seed from the report:

```bash
FAKER_SEED=2026 npm test
```

### 8. Run against the shop in a container

```bash
npm run shop:up                                  # builds and starts it, waits until healthy
BASE_URL=http://localhost:6464 npm test
npm run shop:down
```

### Run it in Docker

The whole suite, inside a Linux container with every browser, against the local shop:

```bash
docker compose run --rm tests                    # starts the shop first, then the tests
docker compose run --rm tests npx playwright test --project=webkit
docker compose down
```

The HTML report lands in `playwright-report/` on your machine.

---

## E. Understanding the CI/CD pipeline

### What is CI/CD?

**Continuous Integration (CI)** means every change is merged often and checked automatically:
the code is built and the tests run on a clean machine, not on someone's laptop. **Continuous
Delivery (CD)** means the result of those checks is delivered somewhere useful automatically.
Here, CD delivers the **test reports** to a website. In a product team, the same pipeline would
also deploy the application once the tests pass.

Companies use it because a bug found minutes after it was written is cheap; a bug found by a
customer is not.

### GitHub Actions in five words

| Term         | Meaning                                     | In this project                      |
| ------------ | ------------------------------------------- | ------------------------------------ |
| **Workflow** | A YAML file in `.github/workflows/`         | [ci.yml](.github/workflows/ci.yml)   |
| **Trigger**  | The event that starts it (`on:`)            | push, pull request, schedule, button |
| **Job**      | A set of steps on one fresh virtual machine | quality, test ×3, report             |
| **Step**     | One command or one reusable action          | `npm ci`, `npx playwright test`      |
| **Runner**   | The machine a job runs on                   | `ubuntu-latest`, provided by GitHub  |

### The pipeline at a glance

```mermaid
flowchart LR
    trigger(["push · pull request<br>schedule · manual"]) --> quality
    quality["🧹 Quality gate<br>run plan · types · lint<br>format · unit tests"]
    quality --> chromium["🧪 chromium"]
    quality --> firefox["🧪 firefox"]
    quality --> webkit["🧪 webkit"]
    chromium & firefox & webkit --> report["📊 Report<br>merge · Allure · dashboard"]
    report --> pages["🌍 GitHub Pages<br>/runs/&lt;number&gt;/"]
    report --> summary["📝 Job summary<br>charts and failures"]
    report --> comment["💬 PR comment"]
```

### When does it run?

| Event                              | What runs                                   | Why                                    |
| ---------------------------------- | ------------------------------------------- | -------------------------------------- |
| **Pull request** into `main`       | everything                                  | Nothing is merged before it is proven  |
| **Push** to `main`                 | everything, and the history of `main` grows | `main` must always be green            |
| **Schedule**, weekdays 06:00 UTC   | everything                                  | The shop changes without a commit here |
| **Manual** (Run workflow button)   | what the form asks for                      | Investigate, compare, replay           |
| A change to `*.md` or `docs/` only | nothing                                     | Documentation cannot break a test      |

The manual form takes the suite, the browser, the shop (public or container), the mocked
weather, the retries and the faker seed. The same from the command line:

```bash
gh workflow run ci.yml -f browser=webkit -f suite=e2e -f mock_weather=true
```

### What happens after you push

1. **🧹 Quality gate**. Installs the dependencies with `npm ci`, writes the **run
   plan** into the summary (built from `playwright test --list`, so it is always current), then
   runs the type check, ESLint, Prettier and the unit tests. If any of them fails, no browser
   starts: there is no point spending minutes testing code that does not compile.
2. **🧪 One job per browser**, in parallel. Each one installs its browser with
   `npx playwright install --with-deps`, optionally starts the shop container with
   `docker compose up -d --wait shop`, and runs its tests. Failures appear as **annotations** on
   the run page and in the pull request's file view. Each job uploads its raw results, **even when
   tests failed**, because that is when they are needed.
3. **📊 Report**. Downloads every job's results and merges them into **one** Playwright report,
   builds the Allure report, the dashboard and the job summary, publishes everything to GitHub
   Pages and comments on the pull request.

### Where to find the results

| What                           | Where                                                                                                      |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| Pass or fail                   | The ✅/❌ next to the commit or pull request, and the badge on this README                                 |
| Run plan                       | Summary of the run, section "📋 Run plan"                                                                  |
| Charts, failed and flaky tests | Summary of the run, written by the Report job                                                              |
| Failure on a code line         | Annotations, on the run page and in the pull request's "Files changed"                                     |
| Dashboard and reports          | `https://hossameldinmohamed.github.io/weather-shopper-playwright/runs/<run>/`, linked under the Report job |
| Latest run of `main`           | https://hossameldinmohamed.github.io/weather-shopper-playwright/                                           |
| The same reports as a file     | The **reports** artifact at the bottom of the run page, kept 14 days                                       |
| Raw logs                       | Click a job, then a step                                                                                   |

### What happens when a test fails

1. The job of that browser turns red; the other browsers carry on (`fail-fast: false`).
2. With one retry (the default on CI), a test that passes the second time is reported as
   **flaky**: the run stays green, and the flaky test is listed in the summary, the dashboard and
   the PR comment.
3. A test that fails twice turns the run red. The summary shows the error and the step it failed
   at, with a link to the test in the Playwright report, where its **trace, screenshot and video**
   are one click away.
4. The pull request cannot be merged while the check is red, once branch protection is on (see
   below).

How to investigate a red run, step by step, is in the [CI/CD guide](docs/ci-cd-guide.md#investigating-a-failed-run).

### Secrets and permissions

This pipeline needs **no secrets**. The shop is public and Stripe's test mode uses a public test
key. Publishing uses the `GITHUB_TOKEN` that GitHub creates for every run and revokes after it.
The workflow gives every job read-only access and grants write access only to the Report job,
and only for the two things it does: push the reports to the `gh-pages` branch and comment on
the pull request. Pull requests from forks get a read-only token from GitHub anyway, so they
keep their reports as an artifact and publish nothing.

If a project needs a secret (an API key, a password), it goes into **Settings → Secrets and
variables → Actions** and reaches the workflow as `${{ secrets.NAME }}`. It never goes into the
code or into `.env.example`. GitHub masks it in the logs.

### One-time setup after forking or cloning

1. **Settings → Pages**: Source **Deploy from a branch**, branch **gh-pages**, folder **/ (root)**.
   The branch appears after the first run of the pipeline.
2. **Settings → Branches → Add rule** for `main`: require a pull request and require the status
   checks `🧹 Quality gate`, `🧪 chromium`, `🧪 firefox` and `🧪 webkit` to pass.
3. **Settings → Actions → General**: leave "Read repository contents" as the default
   permission; the workflow asks for more where it needs it.

### Build your own pipeline

The [CI/CD guide](docs/ci-cd-guide.md) builds this pipeline from an empty file, one block at a
time, and explains every line of [ci.yml](.github/workflows/ci.yml).

---

## F. A real-world workflow example

Here is how a QA engineer would use this repository on a normal working day.

**1. A task arrives.** _"The shop gets a third page, after-sun lotions. Above 45 °C the customer
buys the cheapest lotion with Aloe and the cheapest with Vitamin E."_

**2. Understand the requirement.** Read the tooltip and the ticket, ask the open questions
(what about exactly 45 °C? does it still count as sunscreen weather?), and write the rule down as a decision table, like the one in
[section A](#what-is-this-project).

**3. Identify the test scenarios.** The new rule needs: the boundary values 45 and 46 °C as unit
tests, one e2e scenario for the new page, and a product list check for it.

**4. Implement.** Create a branch and change the code where each kind of knowledge lives:

```bash
git switch -c test/after-sun-lotions
```

- a new entry and its temperature range in [src/data/shopping-rules.ts](src/data/shopping-rules.ts),
- boundary tests in [tests/unit/shopping-logic.spec.ts](tests/unit/shopping-logic.spec.ts),
- no new e2e test: [purchase.spec.ts](tests/e2e/purchase.spec.ts) runs every entry of
  `SHOPPING_RULES`, and the product list check in
  [shop.spec.ts](tests/regression/shop.spec.ts) does too.

**5. Check locally, then push.**

```bash
npm run check && npm run test:unit && npm run test:chromium
git commit -am "test: after-sun lotions above 45 degrees"
git push -u origin test/after-sun-lotions
```

**6. Open a pull request.** The template asks what changed, why and how it was tested. GitHub
Actions starts at once.

**7. Review the results.** When the pipeline ends, the pull request has a comment with the results of
every browser and links to the dashboard and the reports.

**8. Investigate a failure.** Say WebKit failed at _"Stripe · pay"_. Open the test in the
Playwright report, then its trace: the screenshot shows the phone form, the network tab shows
no request to Stripe. Is it the shop, the environment, or the test? A bug in the shop is filed
with the **Bug in the shop** issue form; a failure that is not yet understood with the **Failed
test run** form, which asks for the run link and the faker seed so anybody can replay it.

**9. Merge.** When the checks are green and a colleague approved, the pull request is merged.
The push to `main` runs the pipeline once more and adds the run to the history of `main`.

---

## G. Best practices, limitations and next steps

### Practices this project follows

- Every assertion has a message that says what was expected.
- No fixed waits (`waitForTimeout` is a lint error); wait for a state instead.
- Every test starts from a fresh browser context, so tests run in parallel in any order.
- Random data, but seeded and printed, so any failure can be replayed.
- Known bugs stay visible (`test.fail()`), flaky tests are reported, not hidden.
- Accessibility is tested like behaviour: a baseline of known violations, red on any change.
- `npm ci`, a pinned Playwright version and a pinned shop commit: the same versions everywhere.
- A fast quality gate before the slow tests; least-privilege permissions in CI.

### Mistakes beginners often make

- **`page.waitForTimeout(3000)`**: slow when the page is fast, flaky when it is slow.
- **Assertions inside page objects**: the test stops saying what it checks.
- **CSS selectors copied from DevTools** like `div:nth-child(3) > button`: they break on the next
  redesign.
- **Retrying until green**: a retry that hides a real failure is worse than no test.
- **Tests that depend on each other**: test B fails whenever test A fails, and nobody knows why.
- **Committing `.env`** or reports: secrets leak, and the repository grows with every run.

### Current limitations

- The tests depend on the public shop and on Stripe being reachable (the container removes the
  first dependency, not the second).
- 5% of payments fail by design; one retry absorbs most of it, but a run can still go red on it.
- WebKit on Linux needs a certificate workaround for Stripe (see
  [Troubleshooting](#troubleshooting)).
- The history on GitHub Pages keeps the last 30 runs.

### What could come next

- Visual regression tests with `toHaveScreenshot()`.
- API tests of the shop's `/cart` and `/confirmation` endpoints, faster than the UI.
- A Slack or Teams message when `main` turns red.

### Recording the README GIFs

Both GIFs come from real runs, recorded with Playwright's video option and converted with
[ffmpeg](https://ffmpeg.org):

```bash
# 1. The purchase flow: a config that films the e2e test, slowed down so the eye can follow
cat > record.config.ts <<'TS'
import base from './playwright.config';
import { defineConfig } from '@playwright/test';
export default defineConfig({ ...base, reporter: 'line', outputDir: 'recording',
  projects: [{ name: 'rec', testIgnore: /unit\//, use: { viewport: { width: 1280, height: 720 },
    video: { mode: 'on', size: { width: 1280, height: 720 } }, launchOptions: { slowMo: 350 } } }] });
TS
MOCK_WEATHER=true npx playwright test -c record.config.ts tests/e2e -g moisturizers

# 2. A two-pass GIF: build a palette from the video, then use it (sharp text, small file)
ffmpeg -i recording/*/video.webm -vf "tpad=stop_mode=clone:stop_duration=2,fps=8,scale=800:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle" docs/images/purchase-flow.gif
rm -rf record.config.ts recording
```

The dashboard GIF is the same idea: `npm test`, `npm run dashboard`, serve `site/` with any static
server, and film the page with a `recordVideo` browser context while it scrolls.

---

## Known behaviour of the shop

- **5% of payments fail at random.** The shop's server decides it
  (`random.uniform(0,1) < 0.95` in its source). The test fails with _"The shop declined the
  payment. It declines 5% of payments at random, by design."_
- **Sometimes no product matches.** The shop shows 6 of 9 products; now and then none of them is
  SPF-50. The test fails and lists the products the shop showed.
- **Stripe drops fast keystrokes.** The card number is typed with a short delay per key, and only
  after Stripe has focused its first field, or digits land in the wrong field.
- **Same product added twice** is counted twice but kept once: a real bug, covered by a
  `test.fail()` test.

## Troubleshooting

| Problem                                                               | Fix                                                                                                                                                                               |
| --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `browserType.launch: Executable doesn't exist`                        | Run `npx playwright install`                                                                                                                                                      |
| Tests time out on the first page                                      | The public shop may be down: `npm run shop:up` and `BASE_URL=http://localhost:6464 npm test`                                                                                      |
| `Cannot find module '@playwright/test'`                               | Run `npm ci` in the project folder                                                                                                                                                |
| WebKit fails to start on macOS 14                                     | Playwright's WebKit needs a newer macOS: run it in Docker, `docker compose run --rm tests npx playwright test --project=webkit`                                                   |
| WebKit on Linux: `Unacceptable TLS certificate` from `api.stripe.com` | Already handled: the WebKit project sets `ignoreHTTPSErrors` on Linux only, because WebKit's TLS stack there rejects a certificate chain that Chromium, Firefox and Safari accept |
| Chromium crashes in Docker                                            | Run the container with `--ipc=host` (Compose already does)                                                                                                                        |
| The GitHub Pages link shows 404                                       | Enable Pages for the `gh-pages` branch, see [one-time setup](#one-time-setup-after-forking-or-cloning)                                                                            |

## Credits and license

- The shop under test is [Weather Shopper](https://github.com/qxf2/weather-shopper) by
  [Qxf2 Services](https://qxf2.com), MIT license.
- This project is released under the [MIT license](LICENSE).

Made by [Hossam Eldin Mohamed](https://github.com/hossameldinmohamed).
