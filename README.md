<p align="center">
  <img src="docs/header.svg" alt="ZBD Fleet Log: ZBD's Lightning fleet, from the outside, rebuilt from public data" width="100%" />
</p>

A private health view of ZBD's Lightning fleet, rebuilt from public data only. Ask `zbd@zbd.gg` for twelve one-sat invoices (never paid) and four different nodes sign them in a strict rotation, so the fleet is visible from the outside. The page answers four questions:

- **Which nodes take ZBD's payments?** zlnd0 → zlnd6 → zlnd5 → zlnd1: 12 of 12 invoices followed that rotation. Four more nodes exist but are not in the rotation.
- **How has liquidity changed since 2019?** From one channel in October 2019 to a peak of 19.14 BTC on 22 January 2024, and ≈ 10.3 BTC across 92 channels today, per node.
- **Is the fleet getting calmer?** Force closes were 52 % of closes in 2023 and 3 % in 2026 (1,071 closes since 2020).
- **What changed since the public map froze?** mempool.space's Lightning data stops at 25 August 2026. From the Bitcoin chain and Amboss: 26 closes (25 cooperative, 1 force) and 10 opens; chain and Amboss agree on all 26.

## Demo

[![Watch the demo](docs/demo-poster.jpg)](docs/demo.mp4)

[Watch the demo (1.2 min, mp4, narrated)](docs/demo.mp4)

## How it works

1. **Fetch** (`scripts/fetch-*.ts`, keyless, into a gitignored `cache/`): Lightning gossip from mempool.space (nodes, daily statistics, every channel), the spend of every channel open at the freeze from mempool.space Esplora, each node's channels now from the Amboss public graph, 12 invoices from `zbd@zbd.gg` (reduced to time and signer), and `status.zbdpay.com/history.atom`.
2. **Ledger** (`src/core/`, vitest): one channel ledger keyed by channel id, so channels between two ZBD nodes count once; daily capacity per node; closes by year and month. After the freeze, the close kind comes from the closing transaction:

   ```ts
   force = (locktime >>> 24) === 0x20 && (vin[0].sequence >>> 24) === 0x80 // commitment tx
   ```

3. **Aggregate** (`pnpm aggregate`): anonymous snapshots in `public/data/`. `assertNoIdentifiers` blocks any txid, short channel id, invoice or peer public key; only ZBD's own node keys pass, shown shortened.
4. **Page** (Vite + React, inline SVG): invoice routing from `zbd@zbd.gg` to the four signing nodes, the liquidity stream with the rebuilt stretch hatched, the force-close share per year, a ledger of every open and close since the freeze, partners and a methodology drawer. "Request 4 more" asks for four fresh invoices in the browser and shows which node signed each, only when clicked and at most three times per visit; the invoices are decoded in memory and dropped.

`?intro` opens the step-through intro for the video (click, Space, Enter or → advances; Esc skips).

## Sources and freshness

| What                                                        | Source                                  | Fresh to                                 |
| ----------------------------------------------------------- | --------------------------------------- | ---------------------------------------- |
| Nodes, daily capacity, channels open and closed, close kind | Lightning gossip via mempool.space      | 25 Aug 2026 (frozen)                     |
| Closes after the freeze, and their kind                     | Bitcoin chain via mempool.space Esplora | block 979,146 (7 Dec 2026)               |
| Opens after the freeze, channels per node now               | Amboss public graph                     | 7 Dec 2026                               |
| Which nodes sign invoices                                   | LNURL `zbd@zbd.gg`, decoded locally     | 7 Dec 2026, and live on "Request 4 more" |
| Status entries                                              | `status.zbdpay.com/history.atom`        | 7 Dec 2026                               |

Known limitations (also in the methodology drawer): liquidity up to the freeze uses node statistics less intra-fleet duplicates (largest gap to the ledger 4.3 BTC on 28 Aug 2022); new Amboss channels carry no peer alias; open dates come from the funding block (≈ 1 day).

## Run

```bash
pnpm install
pnpm dev                                    # http://localhost:5173
pnpm typecheck && pnpm lint && pnpm test
pnpm fetch                                  # refresh cache/ (gitignored: it holds identifiers)
pnpm aggregate                              # rebuild public/data
BASE=http://localhost:5173/ pnpm shots      # 1920×1080 and phone screenshots into shots/
```

## Not yet

- Routing fees and volume (not public)
- Unannounced channels
- Alerts on a new force close or a node leaving the invoice rotation
- An agent-readable `fleet.json`

---

Independent prototype by [Akena](https://akena.co) · Public Lightning and Bitcoin data · Not affiliated with ZBD.
