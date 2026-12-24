# Noodle on Windows

Stock Noodle v0.1.5 does not work on this machine. `C:\Users\berna\bin\noodle.exe` is a local build; the stock binary is kept as `noodle-0.1.5.exe`.

The local build is v0.1.5 plus three fixes (it still reports `v0.1.5`):

1. Watcher overflow (`fsnotify: queue or buffer overflow` right after the first schedule): upstream issue poteto/noodle#25, fix from fork `il00k/noodle` commit `0280cb7`.
2. Sessions never exit: Noodle runs `claude --input-format stream-json` and never closes stdin, so every agent hangs after its turn. Local patch in `dispatcher/claude_controller.go`: close stdin when a turn ends with nothing queued, except after an interrupt (steering sends a message right after). Not reported upstream.
3. Post-merge reinstall: Noodle ran `npm ci` in the root checkout after every merge, which left `node_modules` half-installed. Local patch in `worktree/commands_merge.go`: reinstall only when a root dependency file (`package.json`, lockfiles) changed, and surface install failures as merge warnings.

The patched source is the `fix/close-stdin-after-turn` branch of a local clone of `il00k/noodle`; rebuild needs Go and pnpm (UI is embedded).

Behaviours to expect:

- `mode = "supervised"` did not hold merges for review: finished tasks went straight to merge.
- Stale runtime state from an earlier run can wedge a new one: the `schedule` order stays `pending` with no session ever dispatched, and a plain restart does not help. Stop Noodle, run `noodle reset` (clears `.noodle/` only), then `noodle start`.
- A merge needs a clean root checkout. When it failed, the scheduler invented a `fix-root-dirty` task that committed the root changes itself, then deleted the finished task branches and re-dispatched them. Keep the root checkout clean before `noodle start`.
- Every task branch edits `brain/todos.md`, so merges conflict there; resolve by keeping main's file and ticking the item.
- `adapters/backlog-done` rewrites `brain/todos.md` with `sed` in the root checkout, which turned CRLF into LF and made the root dirty, so merges failed. `.gitattributes` pins that file to LF.
- After merging a task that changes `package-lock.json`, Noodle runs `npm ci` in the root checkout. Do not run npm there at the same time: two installs on Windows leave `node_modules` half-deleted (`ENOTEMPTY`, no `.bin/astro`). Recover with `rm -rf node_modules && npm ci` once nothing else is running npm.
- The scheduler runs in the root checkout with the project Stop hook, so a failing type check makes it try to fix things there (it ran `npm install`).
- Vitest also picks up test files inside `.worktrees/`, so test counts in the root are inflated while task worktrees exist.
- In the agent Bash tool, `\n` inside a quoted heredoc fed to `python -` reached Python as a real newline, breaking JS string literals in the edited file. Use the Edit tool for multi-line source edits that contain `\n`.
