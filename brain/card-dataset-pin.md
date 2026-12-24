# Card dataset pin

`DATASET_TAG` in `src/lib/cards.ts` is a git ref of `the-fab-cube/flesh-and-blood-cards`. Its newest tag (v8.2.0) predates Usurp the Shadow Throne (IAR); that set lives only on the unreleased `usurp-the-shadow-throne` branch, so the pin is a commit SHA on that branch (`3568a0c`).

When a new set is missing ("unknown card"), check `git ls-remote --heads` for a set branch before assuming the data does not exist. Pin a commit SHA, never a branch name: the cache file is keyed by the ref, so a moving branch would serve a stale cache forever. Switch back to a release tag once upstream tags one that includes the set.
