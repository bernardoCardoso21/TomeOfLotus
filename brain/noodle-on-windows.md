# Noodle on Windows

Stock Noodle v0.1.5 does not work on this machine. `C:\Users\berna\bin\noodle.exe` is a local build; the stock binary is kept as `noodle-0.1.5.exe`.

The local build is v0.1.5 plus two fixes (it still reports `v0.1.5`):

1. Watcher overflow (`fsnotify: queue or buffer overflow` right after the first schedule): upstream issue poteto/noodle#25, fix from fork `il00k/noodle` commit `0280cb7`.
2. Sessions never exit: Noodle runs `claude --input-format stream-json` and never closes stdin, so every agent hangs after its turn. Local patch in `dispatcher/claude_controller.go`: close stdin when a turn ends with nothing queued, except after an interrupt (steering sends a message right after). Not reported upstream.

Behaviours to expect:

- `mode = "supervised"` did not hold merges for review: finished tasks went straight to merge.
- A merge needs a clean root checkout. When it failed, the scheduler invented a `fix-root-dirty` task that committed the root changes itself, then deleted the finished task branches and re-dispatched them. Keep the root checkout clean before `noodle start`.
- Every task branch edits `brain/todos.md`, so merges conflict there; resolve by keeping main's file and ticking the item.
