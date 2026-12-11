// The live layer, in the browser: the LNURL endpoint sends CORS `*`. Invoices are
// decoded here and dropped: only { ts, alias } leaves these functions.
import { z } from "zod"
import { payee } from "../core/bolt11"
import { type Alias, aliasOf } from "./fleet"

type Fetch = typeof fetch
const LNURL = "https://zbd.gg/.well-known/lnurlp/zbd"

async function json<T>(res: Response, schema: z.ZodType<T>): Promise<T> {
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return schema.parse(await res.json())
}

export type Knock = { ts: number; alias: Alias | null }

/** Ask zbd@zbd.gg for `n` one-sat invoices (never paid); who signed each? */
export async function knock(n = 4, fetchFn: Fetch = fetch): Promise<Knock[]> {
  const { callback } = await json(
    await fetchFn(LNURL),
    z.object({ callback: z.url() }),
  )
  const out: Knock[] = []
  for (let i = 0; i < n; i++) {
    const url = new URL(callback)
    url.searchParams.set("amount", "1000")
    const { pr } = await json(
      await fetchFn(url.toString()),
      z.object({ pr: z.string() }),
    )
    const { pubkey, ts } = payee(pr)
    out.push({ ts, alias: aliasOf(pubkey) })
  }
  return out
}
