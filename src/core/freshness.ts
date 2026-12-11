import type { Chain, Now } from "../../scripts/freshness-schema"
import type { Alias } from "../chain/fleet"
import { heightToTs } from "./heightTime"
import type { Channel } from "./ledger"

export function applyFreshness(
  input: Channel[],
  chain: Chain,
  now: Now,
  epochs: [number, number][],
) {
  const ledger = input.map((c) => ({ ...c, nodes: [...c.nodes] }))
  const known = new Map(ledger.map((c) => [c.shortId, c]))
  const present = new Set<string>()
  for (const [alias, node] of Object.entries(now.nodes) as [
    Alias,
    Now["nodes"][Alias],
  ][]) {
    for (const row of node.channels) {
      present.add(row.shortId)
      const existing = known.get(row.shortId)
      if (existing) {
        if (existing.openSource === "amboss" && !existing.nodes.includes(alias))
          existing.nodes.push(alias)
      } else {
        const channel: Channel = {
          id: row.shortId,
          shortId: row.shortId,
          nodes: [alias],
          peer: "—",
          capacity: row.capacity,
          openTs: heightToTs(Number(row.shortId.split("x")[0]), epochs),
          closeTs: null,
          close: null,
          closeSource: null,
          openSource: "amboss",
        }
        ledger.push(channel)
        known.set(row.shortId, channel)
      }
    }
  }
  const unconfirmedGone: string[] = []
  for (const c of ledger) {
    if (c.openSource !== "gossip" || c.closeTs !== null) continue
    const spend = chain.channels[c.shortId]
    if (!spend) throw new Error("Incomplete chain scan")
    if (spend.spent) {
      c.closeTs = spend.ts
      c.close = spend.kind
      c.closeSource = "chain"
    } else if (!present.has(c.shortId)) unconfirmedGone.push(c.id)
  }
  const closed = ledger.filter((c) => c.closeSource === "chain")
  const opened = ledger.filter((c) => c.openSource === "amboss")
  return {
    ledger,
    since: {
      closes: closed.length,
      cooperative: closed.filter((c) => c.close === "cooperative").length,
      force: closed.filter((c) => c.close === "force").length,
      closedBtc: closed.reduce((s, c) => s + c.capacity, 0) / 1e8,
      opens: opened.length,
      openedBtc: opened.reduce((s, c) => s + c.capacity, 0) / 1e8,
      unconfirmedGone,
    },
  }
}
