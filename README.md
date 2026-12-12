[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/Agstp08/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/Agstp08/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

# Token Launch Radar — make.fun bounty `token-radar-01`

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)

A ranked board of pre-token DeFi protocols, priced by what their token launch would be
worth, with a farm plan for each one. Built for the make.fun bounty
**"Build the best token launch radar"** — $1,325 USDC in escrow, deadline
**Mon 14 Dec 2026 10:00 UTC (17:00 WIB)**. Entry is **free** (the bounty API reports
`entry_fee: null`, verified 2026-12-10).

## What it is

- **Snapshot:** the sealed `input/snapshot.json` shipped with the kit — 758 protocols from
  DefiLlama (`https://api.llama.fi/protocols`, fetched 2026-11-14T01:18:33Z), watchlist of
  40 protocols at or above $50M TVL with no token on record.
- **Board:** 200 rows — all 40 watchlist protocols plus 160 early pre-token protocols
  below the floor, ranked by implied value. Every row carries an implied value, a launch
  score (0–100), why the protocol records no token yet, 3 risks, and a 6-step farm plan
  with cost and time per step.
- **Model (radar-2):** the implied value is TVL × an effective multiple × growth ×
  maturity. The multiple is a 50/50 blend of the flat 0.25 and a **category comparable**:
  the median market-cap / TVL of the snapshot's own live-token protocols in the same
  category (13 categories have one; the rest use the global median 0.246, clamped to
  0.05–1.00). No protocol name is special-cased; one function scores every row.
- **Dashboard:** static HTML+CSS+JS, no network. Sortable board, search + category
  filter, per-protocol detail view (model breakdown, launch score, why-no-token, risks,
  farm plan), and a live-token view showing the market caps the comparables come from.

## Top 10 by implied value

| Rank | Protocol | Category | TVL | Implied value | Launch score |
| --- | --- | --- | --- | --- | --- |
| 1 | Steakhouse Financial | Risk Curators | $2.75B | $539.3M | 62 |
| 2 | Gauntlet | Risk Curators | $1.58B | $321.2M | 64 |
| 3 | Veda | Onchain Capital Allocator | $1.56B | $308.8M | 62 |
| 4 | USDD | CDP | $1.06B | $179.4M | 62 |
| 5 | Upshift | Onchain Capital Allocator | $499.1M | $110.8M | 64 |
| 6 | Nonce Capital | Risk Curators | $513.8M | $74.7M | 45 |
| 7 | Bittensor dTAO | Dexs | $376.0M | $66.8M | 46 |
| 8 | OnRe | RWA | $308.9M | $63.1M | 55 |
| 9 | Symbiotic | Collateral Markets | $253.9M | $54.7M | 59 |
| 10 | OpenTrade | RWA | $241.5M | $54.0M | 58 |

## Run it

Requires Node.js 22.18 or later (built and verified on Node v24.22.1, standard library
only, no install step).

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input input/snapshot.json
```

This writes `out/board.json`, `out/data.js`, `out/dashboard/`, `out/screenshots/` and
`out/dossier.json`. In the grader's container the same program reads `/input/snapshot.json`
and writes to `/output` with no flags.

## Open the dashboard

Serve the folder, or open the file directly — the page reads `data.js` beside it:

```sh
cd ~/workspace/T18-token-radar   # or the out/ directory
python3 -m http.server 8000      # then open http://localhost:8000/dashboard/
```

or open `dashboard/index.html` straight from disk (it loads `../data.js`).

Deep links: `#p=<slug>` opens a protocol's detail view,
`#category=<name>` filters by category, `#q=<text>` searches.

## Files

| Path | What it is |
| --- | --- |
| `main.ts` | Entry program (kit starter, unchanged): reads the snapshot, writes the board, data, dashboard, screenshots and dossier |
| `lib/model.ts` | The radar-2 model: category comparables, implied value, launch score, why-no-token, risks, farm plans |
| `vendor/makefun-board.ts` | The kit's dossier library, **byte-for-byte unmodified** |
| `input/snapshot.json` | The sealed snapshot (758 protocols, watchlist of 40, as of 2026-11-14) |
| `board.json` | The ranked board: 200 rows |
| `data.js` | The dashboard's dataset (`window.RADAR`) |
| `dossier.json` | The judge's dossier, built by `vendor/makefun-board.ts` (707,981 bytes) |
| `dashboard/` | Static page: `index.html`, `app.css`, `app.js` (35,262 bytes total, under the 64 KB judge-read cap) |
| `screenshots/` | `1-board.png`, `2-detail.png`, `3-filtered.png` (1440×900 each) |
| `verify.py` | Local replica of the bounty gate — all 26 checks pass |
| `out/` | Raw output of the last `main.ts` run |
| `kit-bundle.tgz`, `kit.json`, `skill.md`, `requirements.json`, `competition.yaml`, `RULES.txt`, `openapi.json` | Kit and bounty records as fetched 2026-12-10 |

## Verification (2026-12-10)

- `main.ts` runs clean: `758 protocols, 40 on the watchlist, 200 rows scored`.
- `python3 verify.py`: **all 26 gate checks pass** — board shape, ranks 1–200, implied
  non-increasing, 100% watchlist coverage, farm steps 3–12 × 20–600 chars, screenshots
  1440×900 ≤ 512 KiB, dashboard < 64 KB with no network address, dossier ≤ 1.5 MiB.
- `dossier.json` is byte-for-byte what `buildDossier` rebuilds from `out/`.
- The dashboard recomputes every row's implied value from the same figures; all 200
  rows recompute exactly to the number `board.json` carries (verified in Python).
- All 3 screenshots were visually inspected: board, detail view (Steakhouse Financial,
  rank 1), filtered view (Risk Curators, 29 rows shown).

## Limitations

- **Data is frozen at 2026-11-14.** The sealed snapshot is the only input; nothing here
  reflects protocol changes after that date. A protocol that has since launched a token
  would still appear pre-token.
- **"No token" means "records no token".** The snapshot proves only that DefiLlama
  records no market cap, CoinGecko id or symbol; a protocol may still have a token its
  DefiLlama record does not carry.
- **Implied value is a model, not a price.** It assumes the market would pay the
  category comparable for this TVL. The launch score orders protocols; it never predicts
  that a token will launch, or when.
- **No submission was made.** Nothing was submitted to make.fun, no repo was created,
  no keypair or account was used. Submission (repo + transcripts + CLI) is the owner's
  step, before the 14 Dec 2026 10:00 UTC deadline.
- **Kit note:** the kit downloaded fine from `https://make.fun/c/token-radar-01/kit`
  (9,486,234 bytes); all 20 files verify against the kit manifest's sha256. The
  downloaded tarball's own sha256 differs from the manifest's `bundle_sha256` field, but
  every file inside matches the manifest, so the kit contents are verified.
- **Chrome note:** `/opt/meta-chromium/chrome` refuses to start in this VM (Hatch WebGL
  domain policy error) and its `--screenshot` mode hangs; screenshots were taken with
  Remotion's bundled `chrome-headless-shell` 158 via the DevTools protocol instead.
