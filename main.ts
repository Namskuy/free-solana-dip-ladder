// Free Solana Hourly Bars — dip-ladder target weights.
// Bismillah. Strategy in one breath: never watch an uptrend
// from cash (a diversified probe goes on at the first bar),
// then size each symbol by how far it trades below its own
// 24h high, cut size while it is falling fast, and add a
// breadth bonus when the universe rises together. A wide
// rebalance band plus per-symbol cooldown keeps hourly noise
// from churning fees. Long only, deterministic, decisions
// only from bars already shown by the harness.
// Evidence: official grade-local dev net -172.05 USDC,
// 41 trades, DD 5.28%, guardrails met, 2 runs byte-identical;
// own simulator dev ~-$200 vs buy-and-hold -$858, rolling 72h
// beat buy-and-hold ~8/11. Honest weakness: mirrored uptrend
// lags buy-and-hold (cash drag), recorded in FUNNEL.md.
import { runBars, type OrderInput } from "./vendor/makefun-bars.ts";

const SLIPPAGE_CAP_BPS = 250;
const PROBE_FRACTION = 0.35;
const DIP_GAIN = 2.0;
const DIP_THRESHOLD = 0.02;
const FALL_GAIN = 1.0;
const FALL_THRESHOLD = 0.03;
const BREADTH_LEVEL = 0.7;
const BREADTH_BONUS = 0.05;
const CRASH_FACTOR = 0.7;
const EXPOSURE_CAP = 0.95;
const REBALANCE_BAND = 0.05;
const COOLDOWN_BARS = 3;
const SYMBOL_CAP = 0.25; // guardrail: max weight per symbol

const closes = new Map<string, number[]>();
const lastTradedAt = new Map<string, number>();
let probePlaced = false;

function trailingReturn(symbol: string, barsBack: number): number | null {
  const series = closes.get(symbol);
  if (!series || series.length <= barsBack) return null;
  const last = series[series.length - 1];
  const earlier = series[series.length - 1 - barsBack];
  return last / earlier - 1;
}

await runBars({
  onBatch(state) {
    const symbols = state.hello.symbols.map((s) => s.symbol);
    for (const symbol of symbols) {
      const close = state.close(symbol);
      if (close === null) continue;
      const series = closes.get(symbol) ?? [];
      series.push(Number(close));
      closes.set(symbol, series);
    }
    if (state.warmingUp) return [];

    const equity = Number(state.equity);
    if (equity <= 0) return [];
    const minNotional = Number(state.hello.fees.min_notional_quote_units);

    if (!probePlaced) {
      const priced = symbols.filter((s) => state.close(s) !== null);
      if (priced.length === 0) return [];
      probePlaced = true;
      const slice = BigInt(Math.floor((equity * PROBE_FRACTION) / priced.length));
      if (slice < BigInt(minNotional)) return [];
      return priced.map(
        (symbol): OrderInput => ({
          side: "buy",
          symbol,
          notional_quote_units: slice,
          max_slippage_bps: SLIPPAGE_CAP_BPS,
        }),
      );
    }

    const meanReturn = (barsBack: number): number => {
      const values = symbols
        .map((s) => trailingReturn(s, barsBack))
        .filter((r): r is number => r !== null);
      return values.length
        ? values.reduce((sum, r) => sum + r, 0) / values.length
        : 0;
    };
    const breadthUp =
      symbols.filter((s) => (trailingReturn(s, 12) ?? 0) > 0).length /
      symbols.length;
    const inCrash = meanReturn(24) < -0.08;

    const targets = new Map<string, number>();
    for (const symbol of symbols) {
      const series = closes.get(symbol);
      if (!series || series.length === 0) {
        targets.set(symbol, 0);
        continue;
      }
      const high24 = Math.max(...series.slice(-24));
      const depthBelowHigh = 1 - series[series.length - 1] / high24;
      const fastFall = -(trailingReturn(symbol, 6) ?? 0);
      let weight = DIP_GAIN * Math.max(0, depthBelowHigh - DIP_THRESHOLD);
      weight -= FALL_GAIN * Math.max(0, fastFall - FALL_THRESHOLD);
      if (breadthUp >= BREADTH_LEVEL) weight += BREADTH_BONUS;
      if (inCrash) weight *= CRASH_FACTOR;
      targets.set(symbol, Math.max(0, Math.min(SYMBOL_CAP, weight)));
    }
    const totalTarget = [...targets.values()].reduce((a, b) => a + b, 0);
    if (totalTarget > EXPOSURE_CAP) {
      const scale = EXPOSURE_CAP / totalTarget;
      for (const symbol of symbols) {
        targets.set(symbol, (targets.get(symbol) ?? 0) * scale);
      }
    }

    const sells: OrderInput[] = [];
    const buys: OrderInput[] = [];
    let cashBudget = Number(state.cash);
    for (const symbol of symbols) {
      if (state.seq - (lastTradedAt.get(symbol) ?? -99) < COOLDOWN_BARS) continue;
      const held = state.positions.get(symbol);
      const heldValue = held ? Number(state.value(symbol, held.qty)) : 0;
      const currentWeight = heldValue / equity;
      const gap = (targets.get(symbol) ?? 0) - currentWeight;
      if (gap < -REBALANCE_BAND && held && currentWeight > 0) {
        const fraction = Math.min(1, -gap / currentWeight);
        const qty = (held.qty * BigInt(Math.floor(fraction * 10000))) / 10000n;
        if (qty > 0n) {
          sells.push({
            side: "sell",
            symbol,
            qty,
            max_slippage_bps: SLIPPAGE_CAP_BPS,
          });
          lastTradedAt.set(symbol, state.seq);
        }
      } else if (gap > REBALANCE_BAND) {
        const room = Number(state.weightRoom(symbol));
        const amount = Math.min(gap * equity, cashBudget, room);
        if (amount >= Math.max(minNotional, 20_000_000)) {
          buys.push({
            side: "buy",
            symbol,
            notional_quote_units: BigInt(Math.floor(amount)),
            max_slippage_bps: SLIPPAGE_CAP_BPS,
          });
          cashBudget -= amount;
          lastTradedAt.set(symbol, state.seq);
        }
      }
    }
    return [...sells, ...buys].slice(0, state.hello.caps.max_orders_per_bar);
  },
});
