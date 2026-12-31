# Tome of Lotus: rebuild process

Date: 2026-12-25. The v1 codebase was removed in `7a7337e` and is tagged `legacy-v1`. It is not a source of requirements.

## Why this process

v1 passed every check and still failed. The spec made in-browser editing a non-goal, so the code matched the spec but not what the author wanted. Three specs overrode each other, and "done" meant unit tests and a build passed, not that the author could use the feature.

This process puts in three safeguards:

1. **One source of truth.** A single requirements doc. Nothing else defines what the product does.
2. **Requirements are browser flows.** Every requirement is something the author can do by hand on the site, and each one becomes an automated browser test.
3. **The author accepts each slice by using it.** A slice is done only when the author has tried it on the site, not when the tests pass.

## Phases

Each phase ends at a gate, and the next phase does not start until the author approves.

### 1. Requirements session

One question at a time, in plain language. Each part is played back in writing for the author to correct before moving on.

Ground to cover:

- who uses the site (author, readers) and what a normal week of use looks like
- what the author does on the site: write, log games, manage decks, read back
- what readers see and do
- goals, non-goals (each one approved explicitly by the author), anti-goals
- constraints: hosting, cost, devices, where data lives, sign-in
- prior art: sites the author likes and dislikes

Output: `docs/REQUIREMENTS.md`. Each requirement has an ID and is written as a flow:

```
R-07 Add a section to a journal
  Given I am signed in and viewing my journal "Viserai"
  When I click "Add section" below the last section and enter a title
  Then the section appears at the bottom of the journal with today's date
  And it is still there after I reload the page
  And a reader who is not signed in sees it
```

**Gate:** the author approves `REQUIREMENTS.md` as complete and correct.

### 2. Approaches and design

Two or three real ways to build it, with trade-offs and a recommendation. The author picks one. Things to decide: stack, where data is stored and how edits are saved, hosting, auth, and where card data comes from.

Output: `docs/DESIGN.md`, covering architecture, data model, the decisions taken and the options rejected.

**Gate:** the author approves `DESIGN.md`.

### 3. Acceptance tests first

Each requirement becomes one end-to-end browser test (Playwright), with the requirement ID in its name, for example `R-07 add a section to a journal`. The tests are written against the design before any product code exists, and they all fail.

Output: the failing e2e suite, plus a list of test names mapped to requirement IDs for the author to review.

**Gate:** the author agrees that the test list covers the requirements. Passed on 2026-12-31.

### 4. Slice plan

Group the requirements into vertical slices, each usable end to end in the browser. The riskiest or most important flow goes first; adding and editing a section in the browser is the candidate. Each slice lists its requirement IDs, its e2e tests and its unit-level tasks.

Output: `docs/PLAN.md`, written with the writing-plans skill.

**Gate:** the author approves the order and the scope of the first slice. Passed on 2026-12-31.

### 5. Build each slice with TDD

For each slice:

1. Its e2e tests are red.
2. For each unit of logic, write a failing unit test, make it pass, then refactor.
3. Wire the units together until the slice's e2e tests pass.
4. Run the full suite: unit, e2e, type check and build.
5. **Demo:** run the app; the author performs the flows by hand.
6. The author accepts the slice, then it is committed. If the author rejects it, fix the requirement or the code before starting the next slice.

## Standing rules

- **Requirement changes flow downhill:** update `REQUIREMENTS.md` first, then the e2e test, then the code. Never only the code.
- **One spec.** No design addenda that override earlier docs; edit the doc itself.
- **Traceability:** `REQUIREMENTS.md` keeps a table of requirement ID, its e2e test, and its status (not started, red, green, accepted).
- **Done** means the e2e test passes and the author accepted the slice by hand.
- Commits only when the author asks, using Conventional Commits.
