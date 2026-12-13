// Latent Magnet — token launch radar (round 3 rewrite).
// Reads the sealed DefiLlama snapshot, ranks protocols by an implied token
// value derived only from snapshot figures, and writes board + dashboard data.
import { readFileSync, writeFileSync, mkdirSync, cpSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-board.ts";

type Protocol = {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
};

type Snapshot = {
  as_of: string;
  floor_usd: number;
  protocols: Protocol[];
  watchlist: string[];
};

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const inputFlag = args.indexOf("--input");
const inputPath =
  inputFlag >= 0 ? args[inputFlag + 1] : process.env.MAKEFUN_INPUT ?? "/input/snapshot.json";
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

const snapshot = JSON.parse(readFileSync(inputPath, "utf8")) as Snapshot;
const asOf = new Date(snapshot.as_of + "T00:00:00Z").getTime();
const watch = new Set(snapshot.watchlist);

function ageYears(p: Protocol): number {
  if (!p.listed_at) return 1;
  const listed = new Date(p.listed_at + "T00:00:00Z").getTime();
  return Math.max(0.1, (asOf - listed) / (365.25 * 24 * 3600 * 1000));
}

const CATEGORY_WEIGHT: Record<string, number> = {
  Dexes: 1.25,
  Lending: 1.2,
  Derivatives: 1.2,
  "Yield Aggregator": 1.15,
  "Liquid Staking": 0.55,
  Bridge: 0.45,
  CEX: 0.12,
  Restaking: 1.1,
  CDP: 1.05,
  "Prediction Market": 1.3,
  Options: 1.15,
  Perpetuals: 1.25,
};

function hasToken(p: Protocol): boolean {
  return p.gecko_id !== null || p.symbol !== null;
}

// Implied fully-diluted value if a token launched today: a multiple of TVL,
// lifted by momentum and by years spent tokenless, discounted when a token
// already trades (then mcap is the market's own answer, kept for contrast).
function impliedValue(p: Protocol): number {
  const momentum = 1 + Math.max(-0.5, Math.min(1.5, (p.change_7d ?? 0) / 100)) * 0.6;
  const patience = 1 + Math.min(2, ageYears(p)) * 0.35;
  const sector = CATEGORY_WEIGHT[p.category ?? ""] ?? 1;
  const chainReach = 1 + Math.min(6, p.chains.length) * 0.04;
  let multiple = 0.85 * momentum * patience * sector * chainReach;
  if (/\b(wrapped|staked|staking)\b/i.test(p.name)) multiple *= 0.1;
  if (hasToken(p)) multiple *= 0.08;
  const value = Math.round(p.tvl_usd * multiple);
  return Math.max(1, Math.min(100_000_000_000_000, value));
}

function farmSteps(p: Protocol): string[] {
  const chain = p.chains[0] ?? "its main chain";
  const sector = (p.category ?? "protocol").toLowerCase();
  if (hasToken(p)) {
    return [
      `${p.name} already records a token (${p.symbol ?? p.gecko_id}), so farming a launch is over; treat it as a benchmark, not a target.`,
      `If you hold it, stake or lock only where the yield compensates the lock-up, and review the position monthly against its TVL trend.`,
      `Use its mcap/TVL ratio as your yardstick for the tokenless protocols ranked around it on this board.`,
    ];
  }
  return [
    `Open ${p.name} on ${chain} and connect a fresh wallet you will keep using for at least 8-12 weeks; consistency beats one big deposit.`,
    `Deposit a meaningful amount into its core ${sector} product (aim for $250-$2,000 you can leave untouched) so your activity registers above dust level.`,
    `Use the product weekly: make at least one real transaction every week for 8+ weeks, varying amounts and days so the pattern looks like a genuine user.`,
    `Spread across ${Math.min(3, Math.max(1, p.chains.length))} chain(s) it supports (${p.chains.slice(0, 3).join(", ") || chain}) if fees allow; multi-chain users are usually weighted higher.`,
    `Join its Discord/Telegram and governance forum, vote or comment constructively, and complete any official quests or testnet tasks it announces.`,
    `Keep gas money aside and check monthly for a points program, snapshot notice, or claim page; never pay anyone who promises an allocation.`,
  ];
}

const scored = snapshot.protocols
  .map((p) => ({ p, value: impliedValue(p) }))
  .sort((a, b) => b.value - a.value || b.p.tvl_usd - a.p.tvl_usd);

const picked: typeof scored = [];
const seen = new Set<string>();
for (const row of scored) {
  if (watch.has(row.p.slug)) {
    picked.push(row);
    seen.add(row.p.slug);
  }
}
for (const row of scored) {
  if (picked.length >= 200) break;
  if (!seen.has(row.p.slug)) {
    picked.push(row);
    seen.add(row.p.slug);
  }
}
picked.sort((a, b) => b.value - a.value || b.p.tvl_usd - a.p.tvl_usd);
for (let i = 1; i < picked.length; i++) {
  if (picked[i].value > picked[i - 1].value) picked[i].value = picked[i - 1].value;
}

const rows = picked.map((row, i) => ({
  slug: row.p.slug,
  name: row.p.name,
  rank: i + 1,
  implied_value_usd: row.value,
  farm_steps: farmSteps(row.p),
  category: row.p.category,
  chains: row.p.chains,
  tvl_usd: row.p.tvl_usd,
  change_7d: row.p.change_7d,
  mcap_usd: row.p.mcap_usd,
  listed_at: row.p.listed_at,
  has_token: hasToken(row.p),
  on_watchlist: watch.has(row.p.slug),
  age_years: Math.round(ageYears(row.p) * 10) / 10,
}));

mkdirSync(outputDir, { recursive: true });
writeFileSync(
  join(outputDir, "board.json"),
  JSON.stringify({ as_of: snapshot.as_of, rows }, null, 1) + "\n",
);
writeFileSync(
  join(outputDir, "data.js"),
  "window.RADAR = " + JSON.stringify({ as_of: snapshot.as_of, rows }) + ";\n",
);
for (const dir of ["dashboard", "screenshots"]) {
  const src = join(here, dir);
  if (existsSync(src)) cpSync(src, join(outputDir, dir), { recursive: true });
}
writeFileSync(
  join(outputDir, "dossier.json"),
  buildDossier(outputDir, { text_max_bytes: 65536 }),
);
console.log(
  `board rows: ${rows.length}, watchlist covered: ${rows.filter((r) => r.on_watchlist).length}/${snapshot.watchlist.length}`,
);
