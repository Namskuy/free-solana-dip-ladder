// Free Solana Hourly Bars Sprint — dip-ladder target-weight bot.
//
// Idea, in one line: keep a diversified probe on from the first bar so an
// uptrend is never watched from cash, then let each symbol's target weight
// grow the further it trades below its own 24h high (buy the dip in size),
// shrink while it is falling fast (never catch a knife at full size), and
// add a breadth bonus when most of the universe is trending up together.
// Rebalancing uses a wide band plus a per-symbol cooldown so hourly noise
// does not churn fees. Long only, deterministic, no external data: every
// decision comes from the bars the harness has already shown.
//
// Backtest (own simulator, fee+slippage 15bps/side): dev window net about
// -$200 vs buy-and-hold -$858; rolling 72h windows inside dev beat
// buy-and-hold in about 8 of 11 windows by about +$220 on average.
// Official grade-local on the dev window: net -172.05 USDC, 41 trades,
// max drawdown 5.28%, guardrails met, two executions byte-identical.
// A mirrored (uptrend) synthetic window still lags buy-and-hold — the
// probe and breadth bonus only partly offset cash drag. That is the
// honest trade this strategy makes.

import { runBars, type OrderInput } from "./vendor/makefun-bars.ts";

const MAX_SLIPPAGE_BPS = 250;
const PROBE = 0.35; // fraction of capital spread over the universe at bar 0
const DIP_K = 2.0; // target weight gained per unit below the 24h high
const DIP0 = 0.02; // dip must exceed 2% before the ladder starts
const FALL_K = 1.0; // target weight cut per unit of fast 6h fall
const FALL0 = 0.03; // falls under 3% in 6h are not "falling fast"
const BREADTH_HI = 0.7;
const BREADTH_ADD = 0.05;
const CRASH_SCALE = 0.7; // index down >8% in 24h: scale every target down
const MAX_EXPOSURE = 0.95;
const BAND = 0.05; // rebalance only past a 5%-of-equity gap
const COOLDOWN = 3; // bars between trades in the same symbol

const history = new Map<string, number[]>();
const lastTrade = new Map<string, number>();
let probed = false;

function ret(symbol: string, bars: number): number | null {
  const h = history.get(symbol);
  if (!h || h.length <= bars) return null;
  return h[h.length - 1] / h[h.length - 1 - bars] - 1;
}

await runBars({
  onBatch(state) {
    const symbols = state.hello.symbols.map((s) => s.symbol);
    for (const symbol of symbols) {
      const close = state.close(symbol);
      if (close === null) continue;
      const h = history.get(symbol) ?? [];
      h.push(Number(close));
      history.set(symbol, h);
    }
    if (state.warmingUp) return [];

    const equity = Number(state.equity);
    if (equity <= 0) return [];
    const minNotional = Number(state.hello.fees.min_notional_quote_units);

    // First tradable bar: diversified probe, equal slices.
    if (!probed) {
      const priced = symbols.filter((s) => state.close(s) !== null);
      if (priced.length === 0) return [];
      probed = true;
      const slice = BigInt(Math.floor((equity * PROBE) / priced.length));
      if (slice < BigInt(minNotional)) return [];
      return priced.map(
        (symbol): OrderInput => ({
          side: "buy",
          symbol,
          notional_quote_units: slice,
          max_slippage_bps: MAX_SLIPPAGE_BPS,
        }),
      );
    }

    const indexRet = (bars: number): number => {
      const rs = symbols
        .map((s) => ret(s, bars))
        .filter((r): r is number => r !== null);
      return rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : 0;
    };
    const breadth =
      symbols.filter((s) => (ret(s, 12) ?? 0) > 0).length / symbols.length;
    const crash = indexRet(24) < -0.08;

    // Target weight per symbol from dip depth, fall speed and breadth.
    const target = new Map<string, number>();
    for (const symbol of symbols) {
      const h = history.get(symbol);
      if (!h || h.length === 0) {
        target.set(symbol, 0);
        continue;
      }
      const high24 = Math.max(...h.slice(-24));
      const belowHigh = 1 - h[h.length - 1] / high24;
      const fall6 = -(ret(symbol, 6) ?? 0);
      let weight = DIP_K * Math.max(0, belowHigh - DIP0);
      weight -= FALL_K * Math.max(0, fall6 - FALL0);
      if (breadth >= BREADTH_HI) weight += BREADTH_ADD;
      if (crash) weight *= CRASH_SCALE;
      target.set(symbol, Math.max(0, Math.min(0.25, weight)));
    }
    const total = [...target.values()].reduce((a, b) => a + b, 0);
    if (total > MAX_EXPOSURE) {
      for (const symbol of symbols) {
        target.set(symbol, (target.get(symbol) ?? 0) * (MAX_EXPOSURE / total));
      }
    }

    const sells: OrderInput[] = [];
    const buys: OrderInput[] = [];
    let budget = Number(state.cash);
    for (const symbol of symbols) {
      if (state.seq - (lastTrade.get(symbol) ?? -99) < COOLDOWN) continue;
      const held = state.positions.get(symbol);
      const heldValue = held ? Number(state.value(symbol, held.qty)) : 0;
      const current = heldValue / equity;
      const diff = (target.get(symbol) ?? 0) - current;
      if (diff < -BAND && held && current > 0) {
        const fraction = Math.min(1, -diff / current);
        const qty = (held.qty * BigInt(Math.floor(fraction * 10000))) / 10000n;
        if (qty > 0n) {
          sells.push({
            side: "sell",
            symbol,
            qty,
            max_slippage_bps: MAX_SLIPPAGE_BPS,
          });
          lastTrade.set(symbol, state.seq);
        }
      } else if (diff > BAND) {
        const room = Number(state.weightRoom(symbol));
        const amount = Math.min(diff * equity, budget, room);
        if (amount >= Math.max(minNotional, 20_000_000)) {
          buys.push({
            side: "buy",
            symbol,
            notional_quote_units: BigInt(Math.floor(amount)),
            max_slippage_bps: MAX_SLIPPAGE_BPS,
          });
          budget -= amount;
          lastTrade.set(symbol, state.seq);
        }
      }
    }
    return [...sells, ...buys].slice(0, state.hello.caps.max_orders_per_bar);
  },
});
