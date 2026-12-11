import { readFile } from "node:fs/promises"
import { z } from "zod"
import type { Gossip } from "./gossip-schema"

const row = z.object({
  id: z.string(),
  short_id: z.string(),
  capacity: z.number(),
  closing_reason: z.union([z.literal(1), z.literal(2)]).nullable(),
  closing_date: z.number().nullable(),
  node: z.object({ alias: z.string().nullable(), public_key: z.string() }),
})
const capture = z.record(z.string(), z.object({ closed: z.array(row) }))
// Optional local research capture, read from $RESEARCH_CAPTURE; it is never copied into the repository.
export async function mergeResearchCapture(gossip: Gossip) {
  const path = process.env.RESEARCH_CAPTURE
  if (!path) return 0
  let text: string
  try {
    text = await readFile(path, "utf8")
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return 0
    throw error
  }
  const data = capture.parse(JSON.parse(text)),
    seen = new Set(gossip.nodes.flatMap((n) => n.closed.map((c) => c.id)))
  let count = 0
  for (const n of gossip.nodes)
    for (const c of data[n.alias]?.closed ?? [])
      if (!seen.has(c.id)) {
        n.closed.push({
          id: c.id,
          shortId: c.short_id,
          capacity: c.capacity,
          closingReason: c.closing_reason,
          closingDate: c.closing_date,
          peerAlias: c.node.alias ?? "",
          peerPubkey: c.node.public_key,
        })
        seen.add(c.id)
        count++
      }
  return count
}
