import { z } from "zod"
import { type Alias, FLEET } from "../src/chain/fleet"
import { writeCache } from "./cache"
import { type Now, nowSchema } from "./freshness-schema"
import { postJson } from "./http"

const response = z.object({
  data: z.object({
    getNode: z.object({
      graph_info: z.object({
        last_update: z.union([z.string(), z.number()]),
        channels: z.object({
          num_channels: z.number(),
          total_capacity: z.coerce.number(),
          channel_list: z.object({
            list: z.array(
              z.object({
                short_channel_id: z.string(),
                capacity: z.coerce.number(),
              }),
            ),
          }),
        }),
      }),
    }),
  }),
})
const now: Now = {
  fetchedAt: Math.floor(Date.now() / 1000),
  nodes: {} as Now["nodes"],
}
for (const alias of Object.keys(FLEET) as Alias[]) {
  const channels: { shortId: string; capacity: number }[] = []
  let num = 0,
    capacity = 0,
    lastUpdate = ""
  for (let offset = 0; ; offset += 50) {
    const query = `{ getNode(pubkey: "${FLEET[alias].pubkey}") { graph_info { last_update channels { num_channels total_capacity channel_list(page: { limit: 50, offset: ${offset} }) { list { short_channel_id capacity } } } } } }`
    const data = await postJson(
      "https://api.amboss.space/graphql",
      { query },
      response,
    )
    const info = data.data.getNode.graph_info
    num = info.channels.num_channels
    capacity = info.channels.total_capacity
    lastUpdate = String(info.last_update)
    const rows = info.channels.channel_list.list
    channels.push(
      ...rows.map((row) => ({
        shortId: row.short_channel_id,
        capacity: row.capacity,
      })),
    )
    if (rows.length < 50) break
  }
  now.nodes[alias] = { lastUpdate, num, capacity, channels }
  console.log(alias, num, capacity)
}
await writeCache("now.json", now, nowSchema)
