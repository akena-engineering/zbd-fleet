import { z } from "zod"
export const aliasSchema = z.enum([
  "zlnd0",
  "zlnd1",
  "zlnd3",
  "zlnd4",
  "zlnd5",
  "zlnd6",
  "zlnd7",
  "zlnd8",
])
export const channelSchema = z.object({
  id: z.string(),
  shortId: z.string(),
  capacity: z.number(),
  closingReason: z.union([z.literal(1), z.literal(2)]).nullable(),
  closingDate: z.number().nullable(),
  peerAlias: z.string(),
  peerPubkey: z.string(),
})
export const gossipSchema = z.object({
  fetchedAt: z.number(),
  latestGossipDay: z.string(),
  nodes: z.array(
    z.object({
      alias: aliasSchema,
      pubkey: z.string(),
      stats: z.array(
        z.object({
          added: z.number(),
          capacity: z.number(),
          channels: z.number(),
        }),
      ),
      open: z.array(channelSchema),
      closed: z.array(channelSchema),
    }),
  ),
  epochs: z.array(z.tuple([z.number(), z.number()])),
})
export type Gossip = z.infer<typeof gossipSchema>
