// Display formatting. Every date is UTC; BTC values arrive as numbers.
const count = new Intl.NumberFormat("en-US")

export const fmtCount = (n: number) => count.format(Math.round(n))

/** "12.52 BTC"; `digits` 2 by default. */
export const fmtBtc = (btc: number, digits = 2) => `${btc.toFixed(digits)} BTC`

/** A 0–1 share as "3 %". */
export const fmtPct = (share: number) => `${Math.round(share * 100)} %`

// Fixed English month names: en-GB writes "Sept", we want "Sep".
const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ")
const parts = (day: string) => {
  const [y, m, d] = day.split("-").map(Number)
  return { y, m: MONTHS[(m ?? 1) - 1], d }
}

/** "30 Aug 2026" from "2026-08-30" */
export const fmtDate = (day: string) => {
  const p = parts(day)
  return `${p.d} ${p.m} ${p.y}`
}

/** "Aug 2026" from "2026-08" */
export const fmtMonth = (month: string) => {
  const p = parts(`${month}-01`)
  return `${p.m} ${p.y}`
}

/** "7 Dec 2026, 10:27 UTC" from unix seconds */
export function fmtStamp(ts: number): string {
  const iso = new Date(ts * 1000).toISOString()
  return `${fmtDate(iso.slice(0, 10))}, ${iso.slice(11, 16)} UTC`
}

/** "2026-08-30" from unix seconds */
export const dayOf = (ts: number) =>
  new Date(ts * 1000).toISOString().slice(0, 10)
