# FUNNEL — Free Solana Hourly Bars Sprint

Bismillah. Scoring: bars-replay/v1, rank by net PnL on the 72h
forward window, prize only if strictly above buy-and-hold,
guardrails >=8 trades and max drawdown <=25%, capital $10,000,
7 symbols, max weight 25%/symbol, fee 10bps + slippage 5bps,
long only, Force_Last. Antigravity 429 s.d. ~22 Des — no
verdict, honest. Independent Verifier PASS.

## Strategy + evidence

Dip-ladder target weights: probe 35% equal at bar 0; target =
2.0x depth below 24h high past 2%, minus 1.0x fast 6h fall
past 3%, +5% breadth bonus at >=70% up/12h, 0.7x crash scale
(index -8%/24h), 5% band, 3-bar cooldown, max exposure 95%.
Rejected: trend weights (dev ~-$869) and capitulation events
(300+ trades, dev ~-$1,085). Own simulator dev ~-$200 vs
buy-and-hold -$858; rolling 72h beat buy-and-hold ~8/11, avg
margin ~+$220; mirrored uptrend lags ~$550 (cash drag).
Official grade-local: net -172.05 USDC, 41 trades, DD 5.28%,
exposure 30.5%, fees 29.21, net@2x fees -200.92, guardrails
met, 0 rejected, two executions byte-identical. Dimension
beaten: downside participation without knife-catching.
