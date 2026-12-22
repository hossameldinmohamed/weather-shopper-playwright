# Build checklist

The project was built in the phases below, one commit (or a few) per phase, so the git history
reads as the story of the project. Use it as a roadmap to build a similar project from zero:
every phase leaves something that runs.

## Phase 1 – Project setup

- [x] `npm init` and a pinned `@playwright/test` version (browsers are tied to it)
- [x] TypeScript in strict mode (`tsconfig.json`), type check with `npm run typecheck`
- [x] ESLint with `typescript-eslint` and `eslint-plugin-playwright`
- [x] Rule: no `expect` imported in `src/pages/` (page objects do not assert)
- [x] Rule: no CSS/XPath locators without an `eslint-disable` comment that gives the reason
- [x] Prettier, `.editorconfig`, `.nvmrc`
- [x] `.gitignore` for generated output and secrets, `.env.example` for configuration
- [x] Recommended VS Code extensions

## Phase 2 – Understand the system under test

- [x] Read the task in the shop's "i" tooltips and turn it into a decision table
- [x] Explore the markup of every page: what has a role or a label, what does not
- [x] Explore Stripe Checkout on a desktop (iframe) and a phone (popup)
- [x] Find the shop's built-in randomness: weather, 6 of 9 products, 5% declined payments
- [x] Find a real bug: the same product added twice is counted twice but kept once

## Phase 3 – Framework core

- [x] Business rules as data (`src/data/shopping-rules.ts`)
- [x] Pure functions for prices and product choice (`src/utils/products.ts`)
- [x] Page objects, one per page, each returning the next one
- [x] Stripe component that handles iframe and popup with the same API
- [x] Fixtures: seeded test data, optional weather mock
- [x] `playwright.config.ts`: projects per browser and screen, retries, traces, videos

## Phase 4 – Tests

- [x] Unit tests of the rules (boundary values, price formats): `@unit`
- [x] End-to-end purchase, data-driven for both shops: `@e2e`
- [x] Negative payment path (invalid card number): `@regression`
- [x] Shop checks (temperature range, product list, cart counter): `@regression`
- [x] Known bug kept visible with `test.fail()`: `@known-bug`
- [x] Every Stripe test card verified once by hand on Chromium and WebKit

## Phase 5 – Containers

- [x] `Dockerfile` for the tests, on the official Playwright image
- [x] `docker/shop/Dockerfile`: the shop built from its open-source code, pinned to a commit
- [x] `docker-compose.yml`: shop and tests together, one command

## Phase 6 – CI/CD with GitHub Actions

- [x] Triggers: pull request, push to `main`, manual run with inputs, weekday schedule
- [x] `concurrency` cancels outdated runs; `paths-ignore` skips docs-only changes
- [x] Quality gate first: typecheck, lint, format, unit tests (seconds, no browser)
- [x] Run plan in the job summary, built from `playwright test --list`
- [x] Matrix: one job per browser, `fail-fast: false`
- [x] Blob reports merged into one HTML report; Allure report with history
- [x] Job summary with charts (Mermaid) and the failed and flaky tests
- [x] Animated dashboard with a journey map per test, published to GitHub Pages
- [x] Every run kept at its own address, history of the last runs
- [x] Sticky pull request comment with the results
- [x] Least-privilege `permissions`, no secrets needed
- [x] Dependabot for npm and GitHub Actions

## Phase 7 – Documentation and collaboration

- [x] README written as a learning guide
- [x] Architecture, CI/CD guide, design decisions
- [x] Pull request template, issue templates for bugs and failed runs
- [x] `CONTRIBUTING.md`, `LICENSE`

## Phase 8 – Final verification

- [x] Clean install with `npm ci` in a fresh clone
- [x] `npm run check` and the full suite on all browsers
- [x] Docker run of the suite, WebKit included
- [x] Workflow validated with `actionlint`
- [x] All README commands run as written
- [ ] First run on GitHub Actions, GitHub Pages enabled for `gh-pages`, branch protection on `main`

## Ideas for later

- [ ] Visual regression tests with `toHaveScreenshot()`
- [ ] Accessibility checks with `@axe-core/playwright`
- [ ] API-level tests of the shop's `/cart` and `/confirmation` endpoints
- [ ] Slack or Teams notification when `main` turns red
