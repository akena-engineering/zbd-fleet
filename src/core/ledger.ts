import type { Gossip } from "../../scripts/gossip-schema"
import { type Alias, aliasOf } from "../chain/fleet"
import { heightToTs } from "./heightTime"
export type Channel = {
  id: string
  shortId: string
  nodes: Alias[]
  peer: string
  capacity: number
  openTs: number
  closeTs: number | null
  close: "cooperative" | "force" | null
  closeSource: "gossip" | "chain" | null
  openSource: "gossip" | "amboss"
}
export function buildLedger(gossip: Gossip): Channel[] {
  const result = new Map<string, Channel>()
  for (const node of gossip.nodes)
    for (const row of [...node.open, ...node.closed]) {
      const other = aliasOf(row.peerPubkey)
      const existing = result.get(row.id)
      if (existing) {
        if (!existing.nodes.includes(node.alias))
          existing.nodes.push(node.alias)
        existing.nodes.sort()
        continue
      }
      const close =
        row.closingReason === 1
          ? "cooperative"
          : row.closingReason === 2
            ? "force"
            : null
      result.set(row.id, {
        id: row.id,
        shortId: row.shortId,
        nodes: other ? [node.alias, other].sort() : [node.alias],
        peer:
          other ??
          (!row.peerAlias || row.peerPubkey.startsWith(row.peerAlias)
            ? "unnamed node"
            : row.peerAlias),
        capacity: row.capacity,
        openTs: heightToTs(Number(row.shortId.split("x")[0]), gossip.epochs),
        closeTs: row.closingDate,
        close,
        closeSource: close ? "gossip" : null,
        openSource: "gossip",
      })
    }
  return [...result.values()]
}
