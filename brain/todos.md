# Todos

<!-- next-id: 47 -->

Read by `adapters/backlog-sync`: `N. [ ] title #mode [[plans/slug]] deps: ...`. Mode: `sequential` tasks edit `package.json`, `astro.config.mjs` or `src/content.config.ts` and run alone; `parallel` tasks may run alongside other ready tasks. Every task's acceptance includes `npm run check` passing.

## v1

01. [x] card-loader #parallel [[plans/01-card-loader]] deps: none
02. [x] stats #parallel [[plans/02-stats]] deps: none
03. [x] entries #parallel [[plans/03-entries]] deps: none
04. [x] games #sequential [[plans/04-games]] deps: 01
05. [x] deck-parser #parallel [[plans/05-deck-parser]] deps: 01
06. [x] card-mentions #parallel [[plans/06-card-mentions]] deps: 01
07. [x] deck-list #parallel [[plans/07-deck-list]] deps: 05
08. [x] game-log #parallel [[plans/08-game-log]] deps: 04
09. [x] stats-header #parallel [[plans/09-stats-header]] deps: 01, 02, 04
10. [x] journal-plugin #parallel [[plans/10-journal-plugin]] deps: 03
11. [x] article-page #sequential [[plans/11-article-page]] deps: 06, 07, 08, 09, 10
12. [x] home-page #parallel [[plans/12-home-page]] deps: 01, 02, 03, 04
13. [x] styling #sequential [[plans/13-styling]] deps: 11, 12
14. [x] launch-content #parallel [[plans/14-launch-content]] deps: 04, 05, 06

First Noodle run: 01, 02, 03.

## v1.1: sections and deck versions

Design: `docs/superpowers/specs/2026-12-21-sections-and-deck-versions-design.md`. Plan: `docs/superpowers/plans/2026-12-21-sections-and-deck-versions.md`.

20. [x] deck-meta #parallel [[plans/20-deck-meta]] deps: none
21. [x] game-blocks #parallel [[plans/21-game-blocks]] deps: none
22. [x] collapsible-sections #parallel [[plans/22-collapsible-sections]] deps: none
23. [x] journal #parallel [[plans/23-journal]] deps: 20, 21
24. [x] journal-html #parallel [[plans/24-journal-html]] deps: 23
25. [x] remark-journal #parallel [[plans/25-remark-journal]] deps: 23, 24
26. [x] journal-page #sequential [[plans/26-journal-page]] deps: 22, 25
27. [x] journal-content #parallel [[plans/27-journal-content]] deps: 26
28. [x] journal-styling #parallel [[plans/28-journal-styling]] deps: 27

First run: 20, 21, 22.

## v2: changes, charts, sideboard guides, tags, search, RSS

Design: `docs/superpowers/specs/2026-12-22-v2-backlog-design.md`. Plan: `docs/superpowers/plans/2026-12-22-v2-backlog.md`. Replaces backlog items 15-19.

29. [x] deck-diff #parallel [[plans/29-deck-diff]] deps: none
30. [x] charts #parallel [[plans/30-charts]] deps: 29
31. [x] sideboard-model #parallel [[plans/31-sideboard-model]] deps: none
32. [x] sideboard-html #parallel [[plans/32-sideboard-html]] deps: 30, 31
33. [x] section-tags #sequential [[plans/33-section-tags]] deps: none
34. [x] section-index #parallel [[plans/34-section-index]] deps: 33
35. [x] tag-pages #parallel [[plans/35-tag-pages]] deps: 34
36. [x] rss #parallel [[plans/36-rss]] deps: 35
37. [x] search #parallel [[plans/37-search]] deps: 36
38. [x] v2-content #parallel [[plans/38-v2-content]] deps: 32, 37

First run: 29, 31, 33.

## v3: site editor and README

Design: `docs/superpowers/specs/2026-12-23-site-editor-design.md`. Plan: `docs/superpowers/plans/2026-12-23-site-editor.md`.

39. [x] readme #parallel [[plans/39-readme]] deps: none
40. [x] auth-worker #parallel [[plans/40-auth-worker]] deps: none
41. [x] github-repo #parallel [[plans/41-github-repo]] deps: none
42. [x] new-journal-model #parallel [[plans/42-new-journal-model]] deps: none
43. [x] editor-session #parallel [[plans/43-editor-session]] deps: 40, 41
44. [x] new-journal-page #parallel [[plans/44-new-journal-page]] deps: 41, 42, 43
45. [x] delete-journal #parallel [[plans/45-delete-journal]] deps: 41, 43, 44
46. [x] editor-docs #parallel [[plans/46-editor-docs]] deps: 39, 44, 45

First run: 39, 40, 41.

## v4: journal page redesign

Design: `docs/superpowers/specs/2026-12-24-journal-page-redesign-design.md`. Plan: `docs/superpowers/plans/2026-12-24-journal-page-redesign.md`.

47. [x] card-printing #parallel [[plans/47-card-printing]] deps: none
48. [x] journal-sections #parallel [[plans/48-journal-sections]] deps: none
49. [ ] deck-panel #parallel [[plans/49-deck-panel]] deps: 48
50. [ ] game-rows #parallel [[plans/50-game-rows]] deps: 48, 49
51. [ ] journal-top #parallel [[plans/51-journal-top]] deps: 48, 50

First run: 47, 48.
