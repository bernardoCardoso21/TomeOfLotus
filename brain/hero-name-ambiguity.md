# Hero name ambiguity

Dataset v8.2.0 has two adult Auroras (Legacy of Tempest, Shooting Star) and several adult Prisms, so the short names `Aurora` and `Prism` fail `resolveHero` as ambiguous. Use the full name (`hero: Aurora, Shooting Star`).

Gotcha: `games.ts` stores opponents as `heroShortName(...)`, and `StatsHeader.astro` resolves that short name again. So a game against an ambiguous hero fails the build even if `games.yaml` uses the full name. Avoid Aurora/Prism opponents until that is fixed (store the full name or the resolved card).

Since the dataset moved to the `usurp-the-shadow-throne` branch commit (see [[card-dataset-pin]]), `Viserai` also has three adults (Usurper, Between Worlds, the Forsaken) plus the original, so use the full name.
