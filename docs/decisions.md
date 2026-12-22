# Design decisions

Short records of the choices a newcomer might undo by mistake: what was decided, why, and what
it costs. Add a new entry when you make such a choice, in the same pull request.

## 1. Page objects never assert

**Decision.** Page objects act on the page and return values; tests call `expect` with a message.
ESLint rejects `expect` imported in `src/pages/`.
**Why.** Every check of a test, and the reason it failed, is visible in the test file.
**Cost.** A few more lines in the tests.

## 2. Locators by role and text; CSS only with a reason

**Decision.** `getByRole`, `getByText`. The temperature reading, the product cards and the Stripe
fields have no role or stable label, so they use an id or a class, with a comment saying so.
**Why.** Role and text survive redesigns and match what a user sees.
**Cost.** None worth naming.

## 3. Stripe fields by id

**Decision.** Stripe's desktop form (an iframe) and phone form (a popup) share only their field
ids, so `StripeCheckout` uses ids and hides the iframe-or-popup difference behind one API.
**Why.** One code path for every device.
**Cost.** If Stripe renames the ids, every payment test fails at once (and says where).

## 4. The shop's randomness fails the test with a message; CI retries once

**Decision.** A declined payment or a missing product fails the test with a message naming the
cause. CI runs with one retry, so a test that passes on the second attempt is reported as
**flaky** in the summary, the dashboard and the pull request comment. Locally there is no retry.
**Why.** The shop declines 5% of payments by design. Without a retry, about one run in four would
be red for a reason that is not a bug, and people would stop looking at red runs. Without the
flaky report, a retry would hide real instability.
**Cost.** A run can still go red if the same test is declined twice (about 0.25% per test).

## 5. Weather: live by default, mocked on request

**Decision.** Tests reload the home page until the temperature calls for their shop.
`MOCK_WEATHER=true` rewrites the temperature block of the home page on its way to the browser.
**Why.** Live is what a customer sees; mocked makes runs identical and checks every scenario
on every run.
**Cost.** The mock depends on the markup of the weather block; if it changes, the fixture fails
with "The weather block of the home page has changed".

## 6. Seeded test data

**Decision.** Faker is seeded per test from `FAKER_SEED` and the test title; the seed is printed
in the run plan and every report.
**Why.** Varied data finds more problems, and any failure can be replayed exactly.
**Cost.** None.

## 7. Known bugs stay visible with `test.fail()`

**Decision.** The double-add bug has a test marked `test.fail()`.
**Why.** It documents the bug, keeps the run green, and turns red the day the bug is fixed.
**Cost.** Someone must update the test then, which is the point.

## 8. Unit tests for the rules, as a Playwright project

**Decision.** The rules and price parsing are pure functions with their own tests, run by
Playwright as the `unit` project without a browser.
**Why.** Boundary values (18/19, 34/35 °C) are cheap to test there and expensive through the UI.
One runner means one report.
**Cost.** None; a separate unit test framework would add a second tool for the same job.

## 9. WebKit on Linux ignores certificate errors

**Decision.** The `webkit` project sets `ignoreHTTPSErrors` when it runs on Linux.
**Why.** WebKit's TLS stack on Linux rejects the certificate chain of `api.stripe.com` with
"Unacceptable TLS certificate"; Chromium, Firefox and Safari accept it. Verified in the
Playwright 1.66.1 Docker image.
**Cost.** On Linux, WebKit would not notice a broken certificate on the shop. Drop the setting
once WebKit on Linux accepts the chain again.

## 10. The shop can run in a container

**Decision.** `docker/shop/Dockerfile` builds the shop from its source at a pinned commit;
`docker compose up -d --wait shop` starts it, locally and on CI alike.
**Why.** The tests stop depending on the public site's uptime, and a shop change never surprises
a run.
**Cost.** The payment form still comes from Stripe over the internet.

## 11. Browsers installed on the runner, not a Playwright container

**Decision.** CI test jobs run on `ubuntu-latest` and install their browser with
`npx playwright install --with-deps`.
**Why.** The shop container then starts with the same `docker compose` command as on a laptop,
with no container registry, no extra permissions and no image build job.
**Cost.** Every job downloads its browser and libraries, instead of finding them in an image.

## 12. Reports on GitHub Pages, one folder per run

**Decision.** The report job pushes the dashboard, the Playwright report and the Allure report to
the `gh-pages` branch under `runs/<run number>/`, keeps the last 30 runs, and keeps one commit
on the branch.
**Why.** Free for public repositories, no secrets, and every run has a link that keeps working.
**Cost.** Publishing runs one at a time (job-level concurrency).

## 13. The dashboard is plain HTML, generated from Playwright's JSON report

**Decision.** `scripts/build-dashboard.mjs` and `scripts/dashboard.html` use no library and no
build step. The customer journey is derived from the step titles of each test
(`Home ·`, `Shop ·`, `Cart ·`, `Stripe ·`, `Confirmation ·`).
**Why.** Nothing to install or update, and the dashboard can never disagree with the tests: it is
built from their results.
**Cost.** A step title without one of those prefixes does not show on the journey map.
