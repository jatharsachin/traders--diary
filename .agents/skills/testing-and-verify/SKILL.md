---
name: testing-and-verify
description: "Verification workflow using typecheck, lint, test, build, and UI checks. Use before finishing any task or release. Do NOT use as a substitute for reading data-protection rules."
---

Read data-protection first. Its rules override this skill.

# Testing & Verification Workflow

- **Four Mandatory Checks** (run as separate commands, never chained):
  1. `npm run typecheck`
  2. `npm run lint`
  3. `npm test`
  4. `npm run build`
- **Fixture Integrity**: Test fixtures are never edited to make failing tests pass.
- **UI & Edge-Case Verification**: Verify the app with zero trades, with empty `localStorage`, and at `390px` mobile width.
- **Record Count Check**: Always record and report the four counts (`trades`, `bankTransactions`, `subscriptionExpenses`, `brokerAccounts`) before and after every task.
