import { expect, it } from "vitest"
import type { Gossip } from "../../scripts/gossip-schema"
import { FLEET } from "../chain/fleet"
import { buildLedger } from "./ledger"

it("deduplicates intra-fleet channels", () => {
  const row = {
    id: "a",
    shortId: "150x1x0",
    capacity: 100,
    closingReason: 2 as const,
    closingDate: 2100,
    peerAlias: "",
    peerPubkey: FLEET.zlnd1.pubkey,
  }
  const gossip: Gossip = {
    fetchedAt: 0,
    latestGossipDay: "2026-08-30",
    epochs: [
      [1000, 100],
      [2000, 200],
    ],
    nodes: [
      {
        alias: "zlnd0",
        pubkey: FLEET.zlnd0.pubkey,
        stats: [],
        open: [],
        closed: [row],
      },
      {
        alias: "zlnd1",
        pubkey: FLEET.zlnd1.pubkey,
        stats: [],
        open: [],
        closed: [{ ...row, peerPubkey: FLEET.zlnd0.pubkey }],
      },
    ],
  }
  const ledger = buildLedger(gossip)
  expect(ledger).toHaveLength(1)
  expect(ledger[0]?.nodes).toEqual(["zlnd0", "zlnd1"])
  expect(ledger[0]?.close).toBe("force")
})
