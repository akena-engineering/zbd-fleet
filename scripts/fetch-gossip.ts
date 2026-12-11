import { z } from "zod"
import { type Alias, FLEET } from "../src/chain/fleet"
import { readCache, writeCache } from "./cache"
import { type Gossip, gossipSchema } from "./gossip-schema"
import { getJson } from "./http"

const base = "https://mempool.space/api/v1"
const rawChannel = z.object({
  id: z.string(),
  short_id: z.string(),
  capacity: z.number(),
  closing_reason: z.union([z.literal(1), z.literal(2)]).nullable(),
  closing_date: z.number().nullable(),
  node: z.object({ alias: z.string().nullable(), public_key: z.string() }),
})
let gossip: Gossip
try {
  gossip = await readCache("gossip.json", gossipSchema)
} catch {
  const latest = await getJson(
    `${base}/lightning/statistics/latest`,
    z.object({ latest: z.object({ added: z.string() }) }),
  )
  const epochs = await getJson(
    `${base}/mining/difficulty-adjustments/all`,
    z.array(z.tuple([z.number(), z.number()]).rest(z.number())),
  )
  gossip = {
    fetchedAt: Math.floor(Date.now() / 1000),
    latestGossipDay: latest.latest.added.slice(0, 10),
    nodes: [],
    epochs: epochs.map(([ts, height]) => [ts, height]),
  }
}
for (const alias of Object.keys(FLEET) as Alias[]) {
  if (gossip.nodes.some((node) => node.alias === alias)) continue
  const pubkey = FLEET[alias].pubkey
  const stats = await getJson(
    `${base}/lightning/nodes/${pubkey}/statistics`,
    z.array(
      z.object({
        added: z.number(),
        capacity: z.number(),
        channels: z.number(),
      }),
    ),
  )
  const lists: Record<"open" | "closed", z.infer<typeof rawChannel>[]> = {
    open: [],
    closed: [],
  }
  for (const status of ["open", "closed"] as const) {
    for (;;) {
      const page = await getJson(
        `${base}/lightning/channels?public_key=${pubkey}&status=${status}&index=${lists[status].length}`,
        z.array(rawChannel),
      )
      if (!page.length) break
      lists[status].push(...page)
    }
  }
  const convert = (rows: z.infer<typeof rawChannel>[]) =>
    rows.map((row) => ({
      id: row.id,
      shortId: row.short_id,
      capacity: row.capacity,
      closingReason: row.closing_reason,
      closingDate: row.closing_date,
      peerAlias: row.node.alias ?? "",
      peerPubkey: row.node.public_key,
    }))
  gossip.nodes.push({
    alias,
    pubkey,
    stats,
    open: convert(lists.open),
    closed: convert(lists.closed),
  })
  await writeCache("gossip.json", gossip, gossipSchema)
  console.log(alias, stats.length, lists.open.length, lists.closed.length)
}
