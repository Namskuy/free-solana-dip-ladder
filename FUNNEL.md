# FUNNEL — Free Solana Hourly Bars Sprint (e325f39e)

Bismillah. Scoring model checked first (SKILL-UPGRADES solver/bot gate):
bars-replay/v1, rank by net PnL on the 72h forward window after the
19 Dec 07:00 WIB deadline, prize only if strictly above the house
buy-and-hold baseline, guardrails >=8 trades and max drawdown <=25%,
capital $10,000, 7 symbols, max weight 25%/symbol, fee 10bps +
slippage 5bps per side, latency 1 bar, long only, Force_Last.
Field at build: 119 submissions, pot $2.01 top 10, free entry verified
via API (entryFeeUsd null), no prior @namskuy entry.

## Candidates considered

1. Trend/momentum target weights (rank by 6/12/24h return): dev about
   -$869, no better than buy-and-hold (-$858 in own simulator). Rejected.
2. Capitulation event entries (buy 25% x4 on sharp index drops, take
   profit/stop exits): churned 300+ trades, dev about -$1,085. Rejected.
3. Dip-ladder target weights (chosen): probe 35% equal at bar 0, target
   weight grows 2.0x the depth below the 24h high past a 2% threshold,
   cut by fast 6h falls, +5% breadth bonus at >=70% symbols up over 12h,
   targets scaled 0.7x in a >8% 24h index crash, 5% rebalance band,
   3-bar per-symbol cooldown, max exposure 95%.

## Evidence

- Own simulator (15bps/side): dev full window about -$200 vs
  buy-and-hold -$858; rolling 72h windows beat buy-and-hold in about
  8/11 windows, average margin about +$220.
- Official grade-local (process driver, worktree, two executions
  byte-identical): net PnL -172.05 USDC, 41 trades, 7 symbols,
  max drawdown 5.28%, exposure 30.5%, fees 29.21 USDC, net at 2x fees
  -200.92 USDC, guardrails met, 0 rejected orders.
- Honest weakness: a mirrored uptrend synthetic window lags
  buy-and-hold by about $550 (cash drag); probe + breadth bonus only
  partly offset it. Breakout/regime variants tested worse on dev and
  chop, so they were not shipped.
- Antigravity: 429 RESOURCE_EXHAUSTED (reset ~106h at check), no
  verdict — judged against brief, RULES and backtests, recorded honestly.

## Gates (SKILL-UPGRADES general 1-5)

1. Field recorded above. 2. Two-comparator adu: beats buy-and-hold on
dev and rolling windows; no prior own entry to overwrite.
3. Twist: dip-depth target ladder with falling-knife cut, not a
baseline clone. 4. No reward position exists; nothing overwritten.
5. Antigravity 429 recorded, no verdict claimed.
