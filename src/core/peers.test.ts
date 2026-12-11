import { expect, it } from "vitest"
import type { Channel } from "./ledger"
import { peers } from "./peers"

const base: Channel = {
  id: "1",
  shortId: "1x0x0",
  nodes: ["zlnd0"],
  peer: "partner",
  capacity: 100,
  openTs: 1,
  closeTs: null,
  close: null,
  closeSource: null,
  openSource: "gossip",
}
it("finds partners connected to four nodes and labels unnamed peers", () => {
  const rows = (["zlnd0", "zlnd1", "zlnd5", "zlnd6"] as const).map(
    (node, i) => ({ ...base, id: String(i), nodes: [node] }),
  )
  const result = peers([...rows, { ...base, id: "unnamed", peer: "" }])
  expect(result.atAllFour).toEqual(["partner"])
  expect(result.top.some((p) => p.peer === "unnamed node")).toBe(true)
})
