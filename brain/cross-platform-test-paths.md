# Cross-platform test paths

CI runs on Linux; local dev is Windows. A `file:///C:/site/...` URL becomes `C:/site/...` on Windows but `/C:/site/...` on Linux, so fixture paths hard-coded in either form break on the other OS.

Derive fixture paths from the same URL the code under test sees: `new VFile({ path: url }).path`. Do not import `node:url` in tests: `astro check` has no Node types and fails on it.
