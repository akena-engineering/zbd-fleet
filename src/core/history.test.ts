import { expect, it } from "vitest"
import { closesByYear, dailyCapacity } from "./history"
import type { Channel } from "./ledger"

const channel: Channel = {
  id: "a",
  shortId: "1x0x0",
  nodes: ["zlnd0", "zlnd1"],
  peer: "zlnd1",
  capacity: 100000000,
  openTs: Date.parse("2020-01-01T12:00:00Z") / 1000,
  closeTs: Date.parse("2020-01-03T12:00:00Z") / 1000,
  close: "force",
  closeSource: "gossip",
  openSource: "gossip",
}
it("counts each channel once and splits intra-fleet liquidity", () => {
  const days = dailyCapacity([channel], "2020-01-01", "2020-01-03")
  expect(days.map((day) => day.total)).toEqual([100000000, 100000000, 0])
  expect(days[0]?.byNode.zlnd0).toBe(50000000)
  expect(days[0]?.byNode.zlnd1).toBe(50000000)
})
it("groups closes by year", () => {
  expect(closesByYear([channel])).toEqual([
    { year: 2020, cooperative: 0, force: 1, btc: 1 },
  ])
})
