import { z } from "zod"
import { payee } from "../src/core/bolt11"
import { writeCache } from "./cache"
import { getJson } from "./http"

const invoiceSchema = z.array(z.object({ ts: z.number(), pubkey: z.string() }))
const { callback } = await getJson(
  "https://zbd.gg/.well-known/lnurlp/zbd",
  z.object({ callback: z.url() }),
)
const invoices: z.infer<typeof invoiceSchema> = []
for (let i = 0; i < 12; i++) {
  if (i) await new Promise((resolve) => setTimeout(resolve, 1200))
  const url = new URL(callback)
  url.searchParams.set("amount", "1000")
  const { pr } = await getJson(url.toString(), z.object({ pr: z.string() }))
  invoices.push(payee(pr))
}
await writeCache("invoices.json", invoices, invoiceSchema)
