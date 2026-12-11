import { describe, expect, it } from "vitest"
import type { Now } from "../../scripts/freshness-schema"
import { applyFreshness } from "./freshness"
import type { Channel } from "./ledger"

const base: Channel = {
  id: "1",
  shortId: "1x0x0",
  nodes: ["zlnd0"],
  peer: "peer",
  capacity: 100,
  openTs: 1,
  closeTs: null,
  close: null,
  closeSource: null,
  openSource: "gossip",
}
const now = {
  fetchedAt: 1,
  nodes: {
    zlnd0: {
      lastUpdate: "",
      num: 1,
      capacity: 100,
      channels: [{ shortId: "2x0x0", capacity: 200 }],
    },
    zlnd1: {
      lastUpdate: "",
      num: 1,
      capacity: 200,
      channels: [{ shortId: "2x0x0", capacity: 200 }],
    },
  },
} as Now
const epochs: [number, number][] = [
  [100, 1],
  [200, 2],
]
describe("freshness", () => {
  it("merges spends and deduplicates new channels", () => {
    const r = applyFreshness(
      [base],
      {
        tip: { height: 3, ts: 300 },
        channels: { "1x0x0": { spent: true, ts: 300, kind: "force" } },
      },
      now,
      epochs,
    )
    expect(r.since.force).toBe(1)
    expect(r.since.opens).toBe(1)
    expect(r.ledger[1]?.nodes).toEqual(["zlnd0", "zlnd1"])
  })
  it("flags missing unspent channels and retains pending spends", () => {
    const chain = {
      tip: { height: 3, ts: 300 },
      channels: { "1x0x0": { spent: false as const } },
    }
    expect(
      applyFreshness([base], chain, now, epochs).since.unconfirmedGone,
    ).toEqual(["1"])
    const r = applyFreshness(
      [base],
      {
        ...chain,
        channels: { "1x0x0": { spent: true, ts: null, kind: "cooperative" } },
      },
      now,
      epochs,
    )
    expect(r.ledger[0]?.closeSource).toBe("chain")
    expect(r.ledger[0]?.closeTs).toBeNull()
  })
})
