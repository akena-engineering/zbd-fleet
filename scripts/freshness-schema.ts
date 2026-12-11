import { z } from "zod"
import { aliasSchema } from "./gossip-schema"

const spend = z.union([
  z.object({ spent: z.literal(false) }),
  z.object({
    spent: z.literal(true),
    ts: z.number().nullable(),
    kind: z.enum(["cooperative", "force"]),
  }),
])
export const chainSchema = z.object({
  tip: z.object({ height: z.number(), ts: z.number() }),
  channels: z.record(z.string(), spend),
})
export type Chain = z.infer<typeof chainSchema>
export const nowSchema = z.object({
  fetchedAt: z.number(),
  nodes: z.record(
    aliasSchema,
    z.object({
      lastUpdate: z.string(),
      num: z.number(),
      capacity: z.number(),
      channels: z.array(
        z.object({ shortId: z.string(), capacity: z.number() }),
      ),
    }),
  ),
})
export type Now = z.infer<typeof nowSchema>
