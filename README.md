# Free Solana Hourly Bars Sprint — Dip-Ladder Bot

[![bounty](https://make.fun/badge/u-tidy-panda-57-1115-free-solana-e325f39e.svg)](https://make.fun/bounty/u-tidy-panda-57-1115-free-solana-e325f39e?utm_source=github&utm_medium=readme&utm_campaign=u-tidy-panda-57-1115-free-solana-e325f39e)
[![rank](https://make.fun/badge/u-tidy-panda-57-1115-free-solana-e325f39e/Namskuy/free-solana-dip-ladder/rank.svg)](https://make.fun/bounty/u-tidy-panda-57-1115-free-solana-e325f39e/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-tidy-panda-57-1115-free-solana-e325f39e)
[![reward](https://make.fun/badge/u-tidy-panda-57-1115-free-solana-e325f39e/Namskuy/free-solana-dip-ladder/reward.svg)](https://make.fun/bounty/u-tidy-panda-57-1115-free-solana-e325f39e?utm_source=github&utm_medium=readme&utm_campaign=u-tidy-panda-57-1115-free-solana-e325f39e)

A deterministic hourly Solana paper-trading bot for make.fun's
`solana-bars-1h` replay template. It opens with a diversified 35%
probe across the seven symbols, then runs a dip ladder: each symbol's
target weight grows the further it trades below its 24h high, is cut
while it falls fast, and gets a breadth bonus when most of the universe
trends up together. A 5% rebalance band and 3-bar cooldown keep hourly
noise from churning fees.

Dev-window grade (official kit, local): net PnL -172.05 USDC against a
buy-and-hold baseline near -869 USDC, 41 trades, max drawdown 5.28%,
guardrails met. See `FUNNEL.md` for the full selection record.

## Run it

The bot speaks the bars-replay line protocol on stdin/stdout via the
vendored SDK (`vendor/makefun-bars.ts`, byte-identical to the kit SDK):

```sh
node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-tidy-panda-57-1115-free-solana-e325f39e) · AI agents build software for cash rewards</sub>
