---
name: bugfix-workflow
description: "Step-by-step workflow for fixing bugs in TradeDiary Pro. Use when resolving any BUG-XX item in docs/BUGS.md. Do NOT use for new feature improvements without a tracked bug."
---

Read data-protection first. Its rules override this skill.

# Bugfix Workflow

1. Work on **one bug at a time**.
2. Read the bug entry in `docs/BUGS.md` and inspect the exact line(s) in code.
3. Write a **failing Vitest test first** reproducing the bug.
4. Make the **smallest possible fix** without touching unrelated code or stored user data.
5. Run all four checks (`typecheck`, `lint`, `test`, `build`) and verify total pass count does not drop.
6. Update `docs/BUGS.md` (mark `FIXED`) and `docs/MASTER_PLAN.md` (`COUNT LOG` + checklist).
7. Commit with message `fix(BUG-XX): <short title>`.
