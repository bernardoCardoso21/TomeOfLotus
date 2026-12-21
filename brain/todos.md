# Todos

Format is provisional until Noodle is installed (DEVELOPMENT.md step 4). Mode: `sequential` tasks edit `package.json`, `astro.config.mjs` or `src/content.config.ts` and run alone; `parallel` tasks may run alongside other ready tasks. Every task's acceptance includes `npm run check` passing.

## v1

- [x] 01 card-loader · parallel · deps: none · [plan](plans/01-card-loader.md)
- [ ] 02 stats · parallel · deps: none · [plan](plans/02-stats.md)
- [ ] 03 entries · parallel · deps: none · [plan](plans/03-entries.md)
- [ ] 04 games · sequential · deps: 01 · [plan](plans/04-games.md)
- [ ] 05 deck-parser · parallel · deps: 01 · [plan](plans/05-deck-parser.md)
- [ ] 06 card-mentions · parallel · deps: 01 · [plan](plans/06-card-mentions.md)
- [ ] 07 deck-list · parallel · deps: 05 · [plan](plans/07-deck-list.md)
- [ ] 08 game-log · parallel · deps: 04 · [plan](plans/08-game-log.md)
- [ ] 09 stats-header · parallel · deps: 01, 02, 04 · [plan](plans/09-stats-header.md)
- [ ] 10 journal-plugin · parallel · deps: 03 · [plan](plans/10-journal-plugin.md)
- [ ] 11 article-page · sequential · deps: 06, 07, 08, 09, 10 · [plan](plans/11-article-page.md)
- [ ] 12 home-page · parallel · deps: 01, 02, 03, 04 · [plan](plans/12-home-page.md)
- [ ] 13 styling · sequential · deps: 11, 12 · [plan](plans/13-styling.md)
- [ ] 14 launch-content · parallel · deps: 04, 05, 06 · [plan](plans/14-launch-content.md)

First Noodle run: 01, 02, 03.

## Backlog (v2)

No plan files yet; write one when a task is picked up.

- [ ] Deck version history (in-since / out-since change lists)
- [ ] Charts (record over time, per-opponent)
- [ ] Sideboard guides per matchup
- [ ] Search and tags
- [ ] RSS feed
