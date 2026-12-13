[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/Agstp08/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/Agstp08/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

# Latent Magnet — Token Launch Radar

Entry for the [make.fun](https://make.fun) bounty `token-radar-01`:
build the best token launch radar.

`main.ts` (Node 22, standard library only) reads the sealed DefiLlama
snapshot at `/input/snapshot.json`, ranks 200 protocols by an implied
launch value, and writes `/output/board.json`, the dashboard data, and
`/output/dossier.json`.

## The model

Implied value = TVL × 0.85 × momentum × patience × sector × chain reach,
where momentum comes from 7-day TVL change, patience from years spent
with no token recorded, sector from a category prior (DEXes and lending
issue tokens; bridges and CEX products rarely do), and chain reach from
how many chains the protocol runs on. Protocols that already record a
token are discounted and labelled, so the board separates what is still
to come from what already trades. Every watchlist protocol is on the
board; the rest of the 200 rows are the strongest protocols below the
watchlist floor.

Each row carries a concrete farm plan: wallet hygiene, deposit sizing,
weekly activity over 8–12 weeks, multi-chain spread, community
participation, and what to watch for — with costs and time stated.

## The dashboard

`dashboard/` is a dependency-free page: filter by name, category, or
chain; switch between pre-token, watchlist, and already-trading views;
sort by implied value, TVL, growth, or years tokenless; click any row
for its detail and farm plan.

Implied values are this board's own model claim, never a prediction
that a token will launch.
