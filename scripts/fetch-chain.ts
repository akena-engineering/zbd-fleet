import { z } from "zod"
import { closeKind } from "../src/core/closeKind"
import { buildLedger } from "../src/core/ledger"
import { readCache, writeCache } from "./cache"
import { type Chain, chainSchema } from "./freshness-schema"
import { gossipSchema } from "./gossip-schema"
import { getJson, getText } from "./http"

const base = "https://mempool.space/api"
const gossip = await readCache("gossip.json", gossipSchema)
const tipHeight = Number(await getText(`${base}/blocks/tip/height`))
const tipHash = await getText(`${base}/block-height/${tipHeight}`)
const tip = await getJson(
  `${base}/block/${tipHash}`,
  z.object({ timestamp: z.number() }),
)
let chain: Chain
try {
  chain = await readCache("chain.json", chainSchema)
} catch {
  chain = { tip: { height: tipHeight, ts: tip.timestamp }, channels: {} }
}
chain.tip = { height: tipHeight, ts: tip.timestamp }
for (const channel of buildLedger(gossip).filter(
  (row) => row.closeTs === null,
)) {
  if (
    chain.channels[channel.shortId]?.spent &&
    !process.argv.includes("--refresh")
  )
    continue
  const [height, index, vout] = channel.shortId.split("x")
  const hash = await getText(`${base}/block-height/${height}`)
  const txid = await getText(`${base}/block/${hash}/txid/${index}`)
  const spend = await getJson(
    `${base}/tx/${txid}/outspend/${vout}`,
    z.object({ spent: z.boolean(), txid: z.string().optional() }),
  )
  if (!spend.spent) chain.channels[channel.shortId] = { spent: false }
  else {
    if (!spend.txid) throw new Error("Missing spending transaction")
    const tx = await getJson(
      `${base}/tx/${spend.txid}`,
      z.object({
        locktime: z.number(),
        vin: z.array(z.object({ sequence: z.number() })),
        status: z.object({
          confirmed: z.boolean(),
          block_time: z.number().optional(),
        }),
      }),
    )
    chain.channels[channel.shortId] = {
      spent: true,
      ts: tx.status.confirmed ? (tx.status.block_time ?? null) : null,
      kind: closeKind(tx),
    }
  }
  await writeCache("chain.json", chain, chainSchema)
  console.log(Object.keys(chain.channels).length)
}
