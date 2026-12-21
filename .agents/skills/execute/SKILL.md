---
name: execute
description: Implements one Tome of Lotus backlog item from its plan file.
schedule: "When a backlog item with a plan is ready; one execute stage per order."
---

Implement one backlog item from its plan file (`brain/plans/NN-slug.md`) and nothing else.

1. Read `CLAUDE.md`, `docs/SPEC.md` and the plan. Touch only the files the plan lists.
2. Work in a worktree: `noodle worktree create <order-id>`, run commands there with `noodle worktree exec`. Never edit on main.
3. Follow the plan's Interfaces and Tests sections exactly; other tasks depend on those signatures.
4. Verify with `npm run check` (tests + `astro check` + build). It must pass, with no network in tests.
5. Commit in Conventional Commits format (`feat:`, `fix:`, `test:`, `docs:`) with a message naming the task. No comments in code unless the why is non-obvious.
6. Merge with `noodle worktree merge <order-id>`.
7. Mark the item done in `brain/todos.md` (`[x]`) in the same merge.

If the plan is wrong or blocked, stop and report why instead of widening scope.
