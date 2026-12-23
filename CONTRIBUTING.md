# Contributing

Thanks for helping. This page is the short version of how work flows in this repository.

## Workflow

1. Open an issue, or pick one, so the change has a reason written down.
2. Create a branch from `main`: `test/<topic>` for tests, `fix/<topic>`, `ci/<topic>`, `docs/<topic>`.
3. Make the change. Keep it small: one pull request, one purpose.
4. Run the checks before you push:

   ```bash
   npm run check      # types, lint, formatting
   npm test           # every test in every browser
   ```

5. Push and open a pull request. The template asks what changed, why, and how it was tested.
6. CI runs on the pull request and comments the results. A pull request is merged only when
   CI is green and someone has reviewed it.

## Commit messages

[Conventional Commits](https://www.conventionalcommits.org/): a type, a colon, and what the
commit does in the imperative.

```text
test: check the cart total after removing a product
fix: wait for the shop's scripts before opening the cart
ci: upload the shop's log when a container run fails
docs: explain the faker seed in the README
```

## Code rules

- **Assertions live in the tests.** Page objects act on the page and return values; the test
  decides whether a value is right, with a message that says what was expected. ESLint rejects
  `expect` in `src/pages/`.
- **Locators by role, label or text** (`getByRole`, `getByText`). A CSS selector needs an
  `eslint-disable` comment that gives the reason, because the page offers nothing better.
- **No fixed waits.** `waitForTimeout` is rejected by ESLint; wait for a page state instead.
- **Tag every test**: `@e2e`, `@regression`, `@a11y` or `@unit`.
- **Do not hide the shop's randomness.** A declined payment fails the test with a message that
  names the cause. Retries make it visible as "flaky"; they do not make it disappear.
