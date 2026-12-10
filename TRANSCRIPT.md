# Build transcript — #T18 Token Launch Radar (make.fun token-radar-01)

Session: 2026-12-10, ~09:33–09:55 WIB. Agent: Rumi (subagent for the parent agent).
Task: build the full entry locally in `~/workspace/T18-token-radar/`. No submission to
make.fun, no payment, no GitHub repo or push — those are the owner's steps.

## 1. Bounty verification (free entry)

- Opened `https://make.fun/bounty/token-radar-01`: $1,325 reward, ends Mon 14 Dec 2026
  10:00 UTC; 1st $1,000, 2nd–5th $50, 6th–10th $25. No entry fee mentioned on the page.
- Fetched `GET https://make.fun/api/competitions/token-radar-01/requirements`:
  `entry_fee: null` — **verified FREE**. Escrow funded $1,325.00 USDC on Solana
  (`HD6as9UHeN5RwtzgmWmBWbdTaYtTXGNjfXag3Rgby8Rf`), `entries_count: 0`.
  Deadlines: entries close 2026-12-14T10:00:00Z.
- Read `https://make.fun/skill.md` (v1.5.366, 390,604 bytes) and saved a copy as
  `skill.md`. Prerequisites: Node.js 22.18+ and a browser. VM has Node v24.22.1.

## 2. Kit download — SUCCEEDED

- `GET https://make.fun/api/competitions/token-radar-01/kit` returned the kit manifest
  (`agent-fun/kit/v1`, 20 files, `bundle_sha256 ea1c9dcc...`).
- Guessed download routes (`/kit/download`, `/kit.tgz`, `/api/kit/...`) all 404'd.
  The OpenAPI doc (`/api/openapi.public.json`) lists `GET /c/{slug}/kit`.
- `GET https://make.fun/c/token-radar-01/kit` → HTTP 200, 9,486,234 bytes, gzip tarball.
  Extracted to `kit/token-radar-01-kit/` (later removed; the tarball is kept as
  `kit-bundle.tgz`).
- **Verification:** all 20 extracted files match the manifest's sha256 exactly.
  (Note: the tarball file's own sha256 `1af8d143...` differs from the manifest's
  `bundle_sha256` field — the manifest hash appears to cover a different serialization;
  the per-file hashes all verify, so the kit contents are trusted.)
- Kit contents used: `starter/main.ts`, `starter/lib/model.ts` (as the base to improve),
  `starter/vendor/makefun-board.ts`, `starter/dashboard/*`, `starter/LICENSE`,
  `input/snapshot.json` + `input/README.md`, `competition.yaml`, `RULES.txt`.

## 3. Data exploration

- Snapshot: 758 protocols, watchlist 40 slugs, floor $50,000,000, `as_of` 2026-11-14,
  source `DefiLlama https://api.llama.fi/protocols, fetched 2026-11-14T01:18:33.201Z`.
- Live-token protocols with mcap+TVL: 128. Global median mcap/TVL: 0.2138.
  Category medians (n≥3): Lending 0.132, Dexs 0.342, Yield 0.191, RWA 0.275,
  Basis Trading 0.654, Bridge 0.557, Canonical Bridge 0.746, Cross Chain Bridge 1.220,
  Liquid Staking 0.041, Privacy 0.969, CDP 0.169, Yield Aggregator 0.151, Indexes 0.148.
- Pre-token protocols total: 342; rankable below-floor candidates: 195.
- Cross-checked the live DefiLlama API (`https://api.llama.fi/protocols`, HTTP 200,
  9,841,623 bytes) — reachable, but the entry uses only the sealed snapshot, as the
  rules require. The live fetch was a connectivity check only and its data was not used.

## 4. Design decisions

- **Base:** the kit starter is a legitimate starting point ("A starting point, not a
  winner: change the model, the page or the plan; keep the gate's shape"), so the entry
  builds on it rather than re-deriving the gate plumbing.
- **Model radar-2 (the improvement over the starter's flat 0.25×TVL):** the multiple is
  a 50/50 blend of 0.25 and a *category comparable* — the median mcap/TVL of the
  snapshot's own live-token protocols in the same category (n≥3, CEX excluded, clamped
  0.05–1.00; global median fallback). This is the market's own pricing of a token in
  that business, computed from the snapshot, with no name ever special-cased.
- **New row fields:** `launch_likelihood` (0–100 from log TVL, age, growth, comparable),
  `why_no_token` (rule-based: young / institutional-facing / RWA / mature-and-large /
  chain-level / default), `risks` (3 rule-based risks per row), plus
  `model.category_multiple` / `model.effective_multiple`.
- **Farm plans:** starter's 6-step structure kept; `actionFor` extended with Basis
  Trading, Chain, Payments, Governance Incentives, Launchpad/Token Locker, Risk
  Curators; weekly step made category-aware (`weeklyActionFor`).
- **Dashboard:** starter page extended — Launch score column (sortable), detail view
  gains Launch score meter, Why-no-token box, Risks list, and Category/Effective
  multiple rows; model panel states the radar-2 formula and the comparables count.
  Source total 35,262 bytes (< 64 KB judge-read cap), no URLs in dashboard files.

## 5. Build commands (all local, free)

```sh
cd ~/workspace/T18-token-radar
# kit
curl -s "https://make.fun/api/competitions/token-radar-01/kit" -o kit.json
curl -s -L "https://make.fun/c/token-radar-01/kit" -o kit-bundle.tgz
tar xzf kit-bundle.tgz -C kit
# files written by hand: lib/model.ts (radar-2), dashboard/index.html, dashboard/app.css, dashboard/app.js
# vendor/makefun-board.ts + main.ts copied verbatim from the kit; LICENSE, input/snapshot.json copied
python3 -c "from PIL import Image; ..."   # 3 placeholder PNGs so main.ts could bootstrap data.js
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input input/snapshot.json
# -> token radar: 758 protocols, 40 on the watchlist, 200 rows scored (160 early, 24 live set aside)
```

## 6. Screenshot problems and fixes

- `/opt/meta-chromium/chrome` fails at startup: `Hatch WebGL domain policy is required
  for browser startup`; its `--screenshot` mode also hangs. Not used.
- Remotion's bundled `chrome-headless-shell` 158 (`.../node_modules/.remotion/
  chrome-headless-shell/158.0.8127.2-remotion-v3/.../chrome-headless-shell`) also hung
  in `--screenshot` CLI mode (`--virtual-time-budget` and `--timeout` variants, killed
  after 60–210 s with no output).
- **Fix:** launched it with `--remote-debugging-port=9222` (starts fine, answers
  `/json/version`) and drove it over the DevTools protocol with a Node script
  (`/tmp/t18-shots.mjs`, global WebSocket, `Page.captureScreenshot`), 1440×900.
  Three screenshots captured in ~8 s.
- **Bug found in the first screenshots:** the detail view said "which differs from the
  board: the data would be stale" — the page recomputed the implied value from
  `effective_multiple` rounded to 4 decimals in `board.json`, while the board used the
  unrounded value. **Fix:** `lib/model.ts` now stores full-precision multiples, and
  `dashboard/app.js` formats them to 4 decimals for display (`fmtMult`). Re-ran
  main.ts, re-took all three screenshots, re-verified: the detail view now reads
  "the same number board.json carries", and a Python recompute of all 200 rows matches
  `board.json` exactly.

## 7. Verification (final run, 2026-12-10 ~09:48 WIB)

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts --input input/snapshot.json   # exit 0
python3 verify.py   # local replica of the competition.yaml gate — 26/26 PASS
```

- Board: 200 rows, ranks 1–200, implied non-increasing, all distinct enough (not all
  equal), 100% watchlist coverage (40/40), farm steps 6 per row, each 20–600 chars.
- Dashboard: 3 files, 35,262 bytes total, no `http(s)://` in any dashboard file.
- Screenshots: 3× PNG 1440×900, 149,639 / 200,586 / 153,258 bytes (all ≤ 512 KiB);
  visually inspected — board, detail (Steakhouse Financial, rank 1), filtered
  (Risk Curators, 29 rows shown). Gray-range check confirms real content, not blank.
- Dossier: 707,981 bytes (≤ 1.5 MiB), text 35,526 bytes (≤ 65,536); re-running
  `buildDossier` on `out/` reproduces `dossier.json` byte for byte.
- `vendor/makefun-board.ts` is byte-identical to the kit's copy (`cmp` clean);
  `main.ts` is byte-identical to the kit starter's `main.ts`.
- Root copies placed: `board.json`, `dossier.json`, `data.js` (from `out/`).
- Top 5: Steakhouse Financial $539,273,624 · Gauntlet $321,178,290 · Veda
  $308,789,385 · USDD $179,399,012 · Upshift $110,783,097.

## 8. What was NOT done (per the task)

- No submission to make.fun, no CLI `submit`, no keypair/account created, no payment.
- No GitHub repo created, no push, no Issue comment, no Telegram message.
- No paid API or tool used anywhere. Only free public endpoints (make.fun, DefiLlama)
  and local tools (Node, headless Chrome, PIL, ffmpeg present but unused).
