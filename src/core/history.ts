import type { Gossip } from "../../scripts/gossip-schema"
import { type Alias, FLEET } from "../chain/fleet"
import type { Channel } from "./ledger"

const daySeconds = 86400
const dayOf = (ts: number) => new Date(ts * 1000).toISOString().slice(0, 10)
export function dailyCapacity(ledger: Channel[], from: string, to: string) {
  const days = []
  for (
    let ts = Date.parse(`${from}T00:00:00Z`) / 1000;
    ts <= Date.parse(`${to}T00:00:00Z`) / 1000;
    ts += daySeconds
  ) {
    const byNode = Object.fromEntries(
      Object.keys(FLEET).map((a) => [a, 0]),
    ) as Record<Alias, number>
    let total = 0,
      channels = 0
    for (const channel of ledger)
      if (
        channel.openTs < ts + daySeconds &&
        (channel.closeTs === null || channel.closeTs >= ts + daySeconds)
      ) {
        total += channel.capacity
        channels++
        for (const node of channel.nodes)
          byNode[node] += channel.capacity / channel.nodes.length
      }
    days.push({ day: dayOf(ts), byNode, total, channels })
  }
  return days
}
export function closesByYear(ledger: Channel[]) {
  const rows = new Map<
    number,
    { year: number; cooperative: number; force: number; btc: number }
  >()
  for (const channel of ledger)
    if (channel.closeTs !== null && channel.close) {
      const year = new Date(channel.closeTs * 1000).getUTCFullYear()
      const row = rows.get(year) ?? { year, cooperative: 0, force: 0, btc: 0 }
      row[channel.close]++
      row.btc += channel.capacity / 1e8
      rows.set(year, row)
    }
  return [...rows.values()].sort((a, b) => a.year - b.year)
}
export function statsSum(gossip: Gossip) {
  const stats = gossip.nodes.flatMap((n) => n.stats)
  if (!stats.length) return []
  const start = Math.min(
    ...stats.map((s) => Math.floor(s.added / daySeconds) * daySeconds),
  )
  const end = Math.max(
    ...stats.map((s) => Math.floor(s.added / daySeconds) * daySeconds),
  )
  const ordered = gossip.nodes.map((n) =>
    [...n.stats].sort((a, b) => a.added - b.added),
  )
  const indexes = ordered.map(() => 0)
  const last = ordered.map(() => ({ capacity: 0, channels: 0 }))
  const result = []
  for (let ts = start; ts <= end; ts += daySeconds) {
    for (let i = 0; i < ordered.length; i++) {
      const rows = ordered[i] ?? []
      while ((rows[indexes[i] ?? 0]?.added ?? Infinity) < ts + daySeconds) {
        last[i] = rows[indexes[i] ?? 0] as {
          capacity: number
          channels: number
        }
        indexes[i] = (indexes[i] ?? 0) + 1
      }
    }
    result.push({
      day: dayOf(ts),
      capacity: last.reduce((a, b) => a + b.capacity, 0),
      channels: last.reduce((a, b) => a + b.channels, 0),
    })
  }
  return result
}
