// The token radar's model, radar-2: one snapshot of the protocol universe in, one ranked board out.
//
// The board covers every slug in the snapshot's watchlist (the floor, never a ceiling) and adds
// pre-token protocols below the watchlist floor: the early rows the radar exists to find. A protocol
// is pre-token when its index entry records no token (no market cap, no CoinGecko id, no symbol); the
// snapshot's live-token protocols are kept apart and shown as the market's own values, never mixed
// into the ranked board.
//
// Implied value follows only from the snapshot's own figures, in two stages:
//
//   1. A category comparable. For every category, the median market-cap / TVL ratio of the
//      snapshot's own live-token protocols in that category (at least 3 of them, CEX excluded),
//      clamped to [0.05, 1.00]; categories without enough live comparables use the global median
//      across all live-token protocols. This is the market's own pricing of a token in that
//      business, not a number chosen by hand.
//   2. The house formula, with the flat 0.25 multiple replaced by a blend of that flat multiple
//      and the category comparable:
//
//        multiple   = (1 - w) x 0.25 + w x categoryMultiple      (w = 0.5)
//        growth     = clamp(change_7d, -60, 120) per cent
//        growthMult = 1 + (growth / 100) x 0.5
//        maturity   = 0.6 + min(age_days, 1095) / 1095 x 0.4    (age_days unknown: 365)
//        implied    = max(1, round(tvl_usd x multiple x growthMult x maturity))
//
// Launch likelihood (0-100) is a second read of the same figures: size (log TVL), age with no
// token, seven-day growth and the category comparable, each capped so no single input decides it.
// It never predicts a launch; it orders which protocols look closest to one.
//
// "Why no token yet" and the risks are rule-based readings of the same record (age, category, TVL,
// chains, growth). No protocol name is ever special-cased: the same functions score every row.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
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
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's constants, as the dashboard states them and the sandbox may change them. */
export interface ModelConstants {
  base_multiple: number;
  category_weight: number;
  multiple_floor: number;
  multiple_cap: number;
  min_live_for_category: number;
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  unknown_age_days: number;
}

export const MODEL: ModelConstants = {
  base_multiple: 0.25,
  category_weight: 0.5,
  multiple_floor: 0.05,
  multiple_cap: 1.0,
  min_live_for_category: 3,
  growth_weight: 0.5,
  growth_floor: -60,
  growth_cap: 120,
  maturity_floor: 0.6,
  maturity_range: 0.4,
  maturity_days: 1095,
  unknown_age_days: 365,
};

/** The model's version label: the dashboard names it and the rules quote it. */
export const MODEL_VERSION = 'radar-2';

/** How many pre-token protocols below the watchlist floor the early radar carries, by TVL. */
export const EARLY_ROWS = 160;

/** How many live-token protocols the Live token view carries, by market cap. */
export const LIVE_ROWS = 24;

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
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
  token_status: 'pre-token';
  age_days: number | null;
  implied_value_usd: number;
  launch_likelihood: number;
  why_no_token: string;
  risks: string[];
  model: {
    base_multiple: number;
    category_multiple: number;
    effective_multiple: number;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    age_days: number | null;
  };
  farm_steps: string[];
}

/** The dashboard's compact view of one row, with farm plans generated in the page. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  launch_likelihood: number;
  why_no_token: string;
  risks: string[];
  category_multiple: number;
  effective_multiple: number;
  growth_multiplier: number;
  maturity_multiplier: number;
}

/** A live-token protocol: it already trades, so the board shows the market's own value, not a model's. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

/** Everything the dashboard needs: the board, the live set, and the model it runs. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  global_median_multiple: number;
  comparable_categories: number;
  rows: RadarRow[];
  live: LiveRow[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** The median of a non-empty list of numbers. */
function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/**
 * The category comparables: for each category, the median market-cap / TVL ratio of the
 * snapshot's live-token protocols in that category (at least `min_live_for_category` of them,
 * CEX excluded, since exchange tokens price a different business). Categories without enough
 * live protocols fall back to the global median. Both are clamped to [multiple_floor,
 * multiple_cap], so one outlier protocol can never set the multiple.
 */
export function categoryMultiples(
  snapshot: Snapshot,
  model: ModelConstants = MODEL,
): { byCategory: Map<string, number>; globalMedian: number } {
  const live = snapshot.protocols.filter(
    (p) => p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0 && p.category !== 'CEX',
  );
  const globalMedian = Math.min(
    model.multiple_cap,
    Math.max(model.multiple_floor, median(live.map((p) => p.mcap_usd! / p.tvl_usd))),
  );
  const byCategory = new Map<string, number>();
  const grouped = new Map<string, number[]>();
  for (const p of live) {
    const key = p.category ?? 'Other';
    const list = grouped.get(key) ?? [];
    list.push(p.mcap_usd! / p.tvl_usd);
    grouped.set(key, list);
  }
  for (const [key, ratios] of grouped) {
    if (ratios.length >= model.min_live_for_category) {
      byCategory.set(
        key,
        Math.min(model.multiple_cap, Math.max(model.multiple_floor, median(ratios))),
      );
    }
  }
  return { byCategory, globalMedian };
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** The three multipliers and the implied value one protocol gets under `model`. */
export function impliedValue(
  protocol: SnapshotProtocol,
  asOf: string,
  categoryMultiple: number,
  model: ModelConstants,
): {
  implied: number;
  effectiveMultiple: number;
  growthPct: number;
  growthMult: number;
  maturityMult: number;
  age: number | null;
} {
  const age = ageDays(asOf, protocol.listed_at);
  const rawGrowth = finite(protocol.change_7d, 0);
  const growthPct = Math.min(model.growth_cap, Math.max(model.growth_floor, rawGrowth));
  const growthMult = 1 + (growthPct / 100) * model.growth_weight;
  const ageForModel = age ?? model.unknown_age_days;
  const maturityMult =
    model.maturity_floor +
    (Math.min(Math.max(ageForModel, 0), model.maturity_days) / model.maturity_days) *
      model.maturity_range;
  const effectiveMultiple =
    (1 - model.category_weight) * model.base_multiple +
    model.category_weight * categoryMultiple;
  const base = protocol.tvl_usd * effectiveMultiple;
  const implied = Math.max(1, Math.round(base * growthMult * maturityMult));
  return { implied, effectiveMultiple, growthPct, growthMult, maturityMult, age };
}

/**
 * Launch likelihood, 0-100: size (log TVL, 40 points), age with no token (25), seven-day
 * growth (15) and the category comparable (20). Capped parts, so no single input decides it.
 * An ordering aid, never a prediction that a token will launch.
 */
export function launchLikelihood(
  protocol: SnapshotProtocol,
  age: number | null,
  categoryMultiple: number,
  model: ModelConstants,
): number {
  const sizeScore =
    40 * (Math.min(Math.max(Math.log10(Math.max(protocol.tvl_usd, 1) / 1_000_000), 0), 3) / 3);
  const ageForScore = age ?? model.unknown_age_days;
  const ageScore = 25 * (Math.min(Math.max(ageForScore, 0), model.maturity_days) / model.maturity_days);
  const growth = Math.min(40, Math.max(-20, finite(protocol.change_7d, 0)));
  const growthScore = 15 * ((growth + 20) / 60);
  const multipleScore = 20 * Math.min(Math.max(categoryMultiple, 0), 1);
  return Math.max(
    0,
    Math.min(100, Math.round(sizeScore + ageScore + growthScore + multipleScore)),
  );
}

/** A whole-dollar amount as a short string, for the generated sentences. */
function fmtMoney(n: number): string {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  return `$${Math.round(n / 1e3)}K`;
}

/**
 * Why this protocol records no token yet: a rule-based reading of its own record. The snapshot
 * proves only that DefiLlama records no token for it, never that it has none, so the wording
 * says "records no token" throughout.
 */
export function whyNoToken(p: SnapshotProtocol, age: number | null): string {
  const c = (p.category ?? '').toLowerCase();
  const money = fmtMoney(p.tvl_usd);
  if (age === null) {
    return `No listing date is on record, so the protocol's age cannot be dated; it records no token (no market cap, no CoinGecko id, no symbol) while holding ${money} of TVL, and any launch is unconfirmed.`;
  }
  if (age < 180) {
    return `Young protocol, listed ${age} days ago: still in its build-and-grow phase at ${money} of TVL. Most teams launch a token only after product-market fit, so no token on record yet is the normal order, not a delay.`;
  }
  if (c.includes('risk curator') || c.includes('capital allocator') || c.includes('collateral')) {
    return `Institutional-facing ${p.category ?? 'vault'} business at ${money} of TVL: its customers are funds and treasuries, so a public token is a governance choice, not a funding need, and the record shows none after ${age} days.`;
  }
  if (c.includes('rwa')) {
    return `Real-world-asset protocol at ${money} of TVL: value accrues to the underlying assets and to regulated entities, which slows any public token; after ${age} days the record still shows none.`;
  }
  if (age >= 730 && p.tvl_usd >= 500_000_000) {
    return `Mature and large yet still no token after ${age} days at ${money} of TVL: consistent with a deliberate delay, where a points program or a governance launch is the usual next step, not a missing product.`;
  }
  if (c.includes('chain')) {
    return `Chain-level protocol at ${money} of TVL: a chain token is a monetary and governance decision for the whole network, so it moves slower than an app token, and after ${age} days the record shows none.`;
  }
  return `No token is on record (no market cap, no CoinGecko id, no symbol) after ${age} days at ${money} of TVL. The protocol has grown without issuing one, which is common while a team keeps its options open.`;
}

/**
 * Three risks for this protocol, chosen by rule from its own record: momentum, concentration,
 * youth, crowding and the standing risk that no token is ever promised.
 */
export function risksFor(p: SnapshotProtocol, age: number | null): string[] {
  const risks: string[] = [];
  const growth = p.change_7d;
  if (growth !== null && growth < 0) {
    risks.push(
      `TVL fell ${Math.abs(growth).toFixed(1)}% in 7 days: momentum is against a launch premium, and a shrinking base pays farmers less.`,
    );
  }
  if (p.chains.length === 1) {
    risks.push(
      `TVL sits on a single chain (${p.chains[0]}): a chain outage, exploit or incentive cut hits the whole protocol at once.`,
    );
  } else if (p.chains.length >= 5) {
    risks.push(
      `TVL is spread across ${p.chains.length} chains: activity on any one chain may count for little, and bridging between them adds cost and risk.`,
    );
  }
  if (age !== null && age < 180) {
    risks.push(
      `Listed under six months ago: the product is young, the team is unproven at this scale, and the rules of any future launch can still change.`,
    );
  }
  if (p.tvl_usd >= 1_000_000_000) {
    risks.push(
      `At ${fmtMoney(p.tvl_usd)} of TVL the launch, if it comes, is crowded: many farmers chase the same airdrop, diluting any single position.`,
    );
  }
  if ((p.category ?? '').toLowerCase().includes('rwa')) {
    risks.push(
      `Real-world assets bring off-chain counterparties and regulation: a token launch can be delayed or restricted by rules outside the protocol.`,
    );
  }
  if (risks.length < 3) {
    risks.push(
      `No token is promised: a launch may never happen, and farming costs gas, time and the opportunity cost of the capital.`,
    );
  }
  if (risks.length < 3) {
    risks.push(
      `Implied value is a model, not a price: it assumes the market would pay the category comparable for this TVL, which a real launch may not.`,
    );
  }
  if (risks.length < 3) {
    risks.push(
      `Points and airdrop rules are set by the team, not by this board: snapshots can be taken, changed or ended without notice.`,
    );
  }
  return risks.slice(0, 3);
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** Whether a protocol is one the board may rank: pre-token, not an exchange, not a versioned pool. */
export function isRankable(p: SnapshotProtocol): boolean {
  return isPreToken(p) && p.category !== 'CEX' && !VERSIONED.test(p.name);
}

/** The snapshot's protocol by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

/** The headline sentence's figures: how many watchlist slugs, how many rows, how many live protocols. */
export interface BoardSummary {
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  const { byCategory, globalMedian } = categoryMultiples(snapshot, model);
  const multipleFor = (p: SnapshotProtocol): number =>
    byCategory.get(p.category ?? 'Other') ?? globalMedian;
  const index = bySlug(snapshot.protocols);
  const chosen = new Map<string, SnapshotProtocol>();
  // The watchlist is the floor: every slug, even one the snapshot no longer carries (it cannot, but the
  // board's coverage is the gate's row and is never gambled on a missing record).
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // The early radar: pre-token protocols below the watchlist floor, by TVL, capped. Never a replacement
  // for a watchlist row: a chosen protocol stays chosen.
  const early = snapshot.protocols
    .filter((p) => !chosen.has(p.slug) && isRankable(p) && p.tvl_usd < snapshot.floor_usd)
    .sort((a, b) => b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0))
    .slice(0, EARLY_ROWS);
  for (const p of early) chosen.set(p.slug, p);

  const scored = [...chosen.values()].map((p) => {
    const catMult = multipleFor(p);
    const { implied, effectiveMultiple, growthPct, growthMult, maturityMult, age } = impliedValue(
      p,
      snapshot.as_of,
      catMult,
      model,
    );
    return {
      p,
      implied,
      catMult,
      effectiveMultiple,
      growthPct,
      growthMult,
      maturityMult,
      age,
      likelihood: launchLikelihood(p, age, catMult, model),
    };
  });
  scored.sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token' as const,
    age_days: s.age,
    implied_value_usd: s.implied,
    launch_likelihood: s.likelihood,
    why_no_token: whyNoToken(s.p, s.age),
    risks: risksFor(s.p, s.age),
    model: {
      base_multiple: model.base_multiple,
      // Full precision, not rounded: the dashboard recomputes this row from these
      // multiples, and a rounded multiple would make its number differ by a few dollars.
      category_multiple: s.catMult,
      effective_multiple: s.effectiveMultiple,
      growth_pct: s.growthPct,
      growth_multiplier: round4(s.growthMult),
      maturity_multiplier: round4(s.maturityMult),
      age_days: s.age,
    },
    farm_steps: farmSteps(s.p, s.age).map(stepText),
  }));
}

const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** The category's one action, in the words a farmer can follow. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral'))
    return `Supply $${capital} of USDC to ${name} on ${chain} and keep the position open.`;
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm'))
    return `Provide $${capital} of liquidity to ${name}'s main pool on ${chain} and keep the position open.`;
  if (c.includes('bridge'))
    return `Bridge $${capital} of USDC to ${chain} through ${name} and use the bridged funds in its app.`;
  if (c.includes('staking') || c.includes('restak'))
    return `Stake $${capital} of the chain's staking asset through ${name} and keep the receipt.`;
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('options'))
    return `Deposit $${capital} of USDC as margin on ${name} and open one small hedge.`;
  if (c.includes('prediction'))
    return `Fund $${capital} and place one market position on ${name}.`;
  if (c.includes('curator') || c.includes('allocator') || c.includes('risk'))
    return `Deposit $${capital} into a ${name} vault on ${chain} and keep the shares.`;
  if (c.includes('stable'))
    return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain}.`;
  if (c.includes('rwa'))
    return `Mint $${capital} of the protocol's yield asset on ${chain} and hold it.`;
  if (c.includes('insurance'))
    return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy.`;
  if (c.includes('basis'))
    return `Deposit $${capital} of USDC into ${name}'s basis vault on ${chain} and keep the position open.`;
  if (c.includes('chain'))
    return `Bridge $${capital} of USDC to ${name}'s chain and use one of its native apps.`;
  if (c.includes('payment'))
    return `Route $${capital} of payments through ${name} on ${chain} and keep the account active.`;
  if (c.includes('governance'))
    return `Deposit $${capital} into ${name} on ${chain} and vote in its next governance round.`;
  if (c.includes('launchpad') || c.includes('locker'))
    return `Deposit $${capital} into ${name} on ${chain} and keep the position through the next launch.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}

/** The category's weekly qualifying action, so the plan repeats what the protocol rewards. */
function weeklyActionFor(p: SnapshotProtocol): string {
  const c = (p.category ?? '').toLowerCase();
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral'))
    return 'a deposit, a borrow, a repayment or a vote';
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm'))
    return 'a swap, a liquidity adjustment or a vote';
  if (c.includes('bridge')) return 'a bridge, a swap or a vote';
  if (c.includes('staking') || c.includes('restak')) return 'a stake, a restake or a vote';
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('options'))
    return 'a trade, a margin adjustment or a vote';
  if (c.includes('prediction')) return 'a market position or a vote';
  if (c.includes('curator') || c.includes('allocator') || c.includes('risk'))
    return 'a vault deposit, a rebalance or a vote';
  return 'a deposit, a swap or a vote';
}

/**
 * A protocol's farm plan: six steps, each an action with a cost and a time. The plan is derived from
 * the protocol's own record (category, chains, TVL, age), never from a hand-written list of names.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const action = actionFor(p, capital, chain);
  const weekly = weeklyActionFor(p);
  return [
    {
      text: `Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.`,
      cost: 'under $3 of gas for the first transaction',
      time: '5 minutes',
    },
    {
      text: action,
      cost: `$${capital} of capital and about $${capital >= 150 ? 8 : 4} of gas`,
      time: '15 minutes to set up',
    },
    {
      text: `Make one qualifying action each week, such as ${weekly}.`,
      cost: 'about $2 of gas a week',
      time: '10 minutes a week',
    },
    {
      text: `Hold the position for at least ${hold} days so the activity is counted in more than one snapshot.`,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
    },
    {
      text: `Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes.`,
      cost: 'no fee to check, and never pay to claim',
      time: '10 minutes',
    },
    {
      text: `Write the wallet, the dates and every transaction in a farm log so you can repeat the position or unwind it.`,
      cost: 'nothing but the log',
      time: '5 minutes',
    },
  ];
}

/** The live-token protocols, by market cap, for the dashboard's Live token view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));
}

/** A board row's compact form for data.js, with the farm plan generated in the page. */
export function radarRow(row: BoardRow): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    launch_likelihood: row.launch_likelihood,
    why_no_token: row.why_no_token,
    risks: row.risks,
    category_multiple: row.model.category_multiple,
    effective_multiple: row.model.effective_multiple,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const live = liveRows(snapshot);
  const early = board.filter((r) => !snapshot.watchlist.includes(r.slug)).length;
  const { byCategory, globalMedian } = categoryMultiples(snapshot, model);
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    global_median_multiple: round4(globalMedian),
    comparable_categories: byCategory.size,
    rows: board.map(radarRow),
    live,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
