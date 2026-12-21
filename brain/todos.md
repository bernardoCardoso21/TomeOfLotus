# Todos

<!-- next-id: 20 -->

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
10. [ ] journal-plugin #parallel [[plans/10-journal-plugin]] deps: 03
11. [ ] article-page #sequential [[plans/11-article-page]] deps: 06, 07, 08, 09, 10
12. [ ] home-page #parallel [[plans/12-home-page]] deps: 01, 02, 03, 04
13. [ ] styling #sequential [[plans/13-styling]] deps: 11, 12
14. [ ] launch-content #parallel [[plans/14-launch-content]] deps: 04, 05, 06

First Noodle run: 01, 02, 03.

## Backlog (v2)

No plan files yet; write one when a task is picked up.

15. [ ] Deck version history (in-since / out-since change lists)
16. [ ] Charts (record over time, per-opponent)
17. [ ] Sideboard guides per matchup
18. [ ] Search and tags
19. [ ] RSS feed
