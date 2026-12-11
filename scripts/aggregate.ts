import { mkdir, readFile, writeFile } from "node:fs/promises"
import { z } from "zod"
import { type Alias, aliasOf, FLEET, FLEET_PUBKEYS } from "../src/chain/fleet"
import { applyFreshness } from "../src/core/freshness"
import { closesByYear, dailyCapacity, statsSum } from "../src/core/history"
import { buildLedger } from "../src/core/ledger"
import { peers } from "../src/core/peers"
import { rotation } from "../src/core/rotation"
import { parseAtom } from "../src/core/status"
import { assertNoIdentifiers, schemas } from "../src/data/snapshot"
import { readCache } from "./cache"
import { chainSchema, nowSchema } from "./freshness-schema"
import { gossipSchema } from "./gossip-schema"
import { mergeResearchCapture } from "./research-capture"

const gossip = await readCache("gossip.json", gossipSchema),
  chain = await readCache("chain.json", chainSchema),
  now = await readCache("now.json", nowSchema)
const invoices = await readCache(
  "invoices.json",
  z.array(z.object({ ts: z.number(), pubkey: z.string() })),
)
const mergedResearch = await mergeResearchCapture(gossip)
const original = buildLedger(gossip),
  merged = applyFreshness(original, chain, now, gossip.epochs),
  ledger = merged.ledger
const day = (ts: number) => new Date(ts * 1000).toISOString().slice(0, 10),
  btc = (sat: number) => Math.round(sat / 1e4) / 1e4
const freeze = gossip.latestGossipDay,
  end = day(chain.tip.ts),
  stats = statsSum(gossip),
  from = stats[0]?.day
if (!from) throw new Error("No statistics")
const daily = dailyCapacity(ledger, from, end),
  historic = dailyCapacity(original, from, freeze)
const statMap = new Map(stats.map((r) => [r.day, r])),
  aliases = Object.keys(FLEET) as Alias[]
const current = Object.fromEntries(
  aliases.map((a) => [a, { capacity: 0, channels: 0 }]),
) as Record<Alias, { capacity: number; channels: number }>
const sorted = gossip.nodes.map((node) => ({
  alias: node.alias,
  rows: [...node.stats].sort((a, b) => a.added - b.added),
  index: 0,
}))
let maxGap = 0,
  maxGapDay = ""
const days = daily.map((r) => r.day),
  byNode = Object.fromEntries(aliases.map((a) => [a, []])) as unknown as Record<
    Alias,
    number[]
  >,
  total: number[] = [],
  channels: number[] = []
for (const row of daily) {
  if (row.day <= freeze) {
    const endTs = Date.parse(`${row.day}T00:00:00Z`) / 1000 + 86400
    for (const x of sorted)
      while ((x.rows[x.index]?.added ?? Infinity) < endTs) {
        const stat = x.rows[x.index++]
        if (stat)
          current[x.alias] = {
            capacity: stat.capacity,
            channels: stat.channels,
          }
      }
    const open = original.filter(
      (c) =>
        c.nodes.length > 1 &&
        c.openTs < endTs &&
        (c.closeTs === null || c.closeTs >= endTs),
    )
    const split = Object.fromEntries(
      aliases.map((a) => [a, current[a].capacity]),
    ) as Record<Alias, number>
    for (const c of open)
      for (const node of c.nodes)
        split[node] -= c.capacity * (1 - 1 / c.nodes.length)
    for (const a of aliases) byNode[a].push(btc(split[a]))
    const capacity = Object.values(split).reduce((a, b) => a + b, 0)
    total.push(btc(capacity))
    channels.push(row.channels)
    const gap = Math.abs(
      capacity - (historic.find((h) => h.day === row.day)?.total ?? 0),
    )
    if (gap > maxGap) {
      maxGap = gap
      maxGapDay = row.day
    }
    if (row.day === freeze && gap > 1e8)
      throw new Error("Freeze statistics differ from ledger by more than 1 BTC")
  } else {
    for (const a of aliases) byNode[a].push(btc(row.byNode[a]))
    total.push(btc(row.total))
    channels.push(row.channels)
  }
}
const peakIndex = total.indexOf(
  Math.max(...total.slice(0, days.indexOf(freeze) + 1)),
)
const closed = ledger.filter((c) => c.closeTs !== null && c.close),
  byMonth = new Map<
    string,
    { month: string; cooperative: number; force: number }
  >(),
  byDay = new Map<string, { day: string; closes: number; force: number }>()
for (const c of closed) {
  if (c.closeTs === null || !c.close) continue
  const d = day(c.closeTs),
    month = d.slice(0, 7),
    m = byMonth.get(month) ?? { month, cooperative: 0, force: 0 }
  m[c.close]++
  byMonth.set(month, m)
  const b = byDay.get(d) ?? { day: d, closes: 0, force: 0 }
  b.closes++
  if (c.close === "force") b.force++
  byDay.set(d, b)
}
const chainClosed = ledger.filter((c) => c.closeSource === "chain"),
  opened = ledger.filter((c) => c.openSource === "amboss"),
  present = new Set(
    Object.values(now.nodes).flatMap((n) => n.channels.map((c) => c.shortId)),
  )
const gone = original.filter(
  (c) => c.closeTs === null && !present.has(c.shortId),
).length
const order = invoices
  .map((i) => aliasOf(i.pubkey))
  .filter((a): a is Alias => a !== null)
const status = parseAtom(await readFile("cache/status.atom", "utf8")).map(
  (e) => ({
    ...e,
    forceClosesPm2d: closed.filter(
      (c) =>
        c.close === "force" &&
        c.closeTs !== null &&
        Math.abs(
          Date.parse(`${e.day}T00:00:00Z`) -
            Date.parse(`${day(c.closeTs)}T00:00:00Z`),
        ) <=
          2 * 86400000,
    ).length,
  }),
)
const results = {
  meta: {
    gossipFrozenAt: freeze,
    chainTip: chain.tip,
    nowFetchedAt: now.fetchedAt,
    invoicesAt: invoices.at(-1)?.ts ?? 0,
    generatedAt: Math.floor(Date.now() / 1000),
    knownLimitations: [
      `Maximum historical statistics-minus-ledger gap: ${(maxGap / 1e8).toFixed(4)} BTC on ${maxGapDay}; statistics are used through the gossip boundary, less identifiable intra-fleet duplication.`,
      "Current gossip capture is 2026-08-25 with 1,033 unique closes; the research capture recorded 1,044 through 2026-08-30. The local research capture supplies missing closes by channel id when available.",
      "New Amboss channels have no peer identity in this capture and are excluded from peer counts.",
    ],
  },
  nodes: aliases.map((a) => {
    const node = gossip.nodes.find((n) => n.alias === a)
    const stat = node?.stats.slice().sort((x, y) => x.added - y.added)[0]
    const last = node?.stats.slice().sort((x, y) => y.added - x.added)[0]
    return {
      alias: a,
      pubkeyShort: `${FLEET[a].pubkey.slice(0, 8)}…${FLEET[a].pubkey.slice(-4)}`,
      inRotation: FLEET[a].inRotation,
      firstSeen: stat ? day(stat.added) : "",
      now: { channels: now.nodes[a].num, btc: btc(now.nodes[a].capacity) },
      atFreeze: {
        channels: last?.channels ?? 0,
        btc: btc(last?.capacity ?? 0),
      },
    }
  }),
  liquidity: {
    days,
    byNode,
    total,
    channels,
    freezeIndex: days.indexOf(freeze),
    peak: {
      day: days[peakIndex] ?? "",
      btc: total[peakIndex] ?? 0,
      channels: channels[peakIndex] ?? 0,
    },
  },
  closes: {
    byYear: closesByYear(ledger),
    byMonth: [...byMonth.values()].sort((a, b) =>
      a.month.localeCompare(b.month),
    ),
    total: {
      channels: closed.length,
      force: closed.filter((c) => c.close === "force").length,
      btc: btc(closed.reduce((s, c) => s + c.capacity, 0)),
    },
    busiestDay: [...byDay.values()].sort((a, b) => b.force - a.force)[0] ?? {
      day: "",
      closes: 0,
      force: 0,
    },
  },
  since: {
    from: freeze,
    to: end,
    closes: chainClosed.map((c) => ({
      day: c.closeTs === null ? "" : day(c.closeTs),
      node: c.nodes[0] as Alias,
      peer: c.peer,
      btc: btc(c.capacity),
      kind:
        c.closeTs === null
          ? ("closing" as const)
          : (c.close as "force" | "cooperative"),
    })),
    opens: opened.map((c) => ({
      day: day(c.openTs),
      node: c.nodes[0] as Alias,
      peer: c.peer,
      btc: btc(c.capacity),
    })),
    agree: { chainSpent: chainClosed.length, ambossGone: gone },
    unconfirmedGone: merged.since.unconfirmedGone.length,
  },
  peers: peers(
    ledger,
    new Map(
      gossip.nodes.flatMap((n) =>
        [...n.open, ...n.closed].map(
          (c) => [c.id, c.peerPubkey] as [string, string],
        ),
      ),
    ),
    original,
  ),
  rotation: { at: invoices.at(-1)?.ts ?? 0, order, ...rotation(order) },
  status,
}
await mkdir("public/data", { recursive: true })
for (const [name, value] of Object.entries(results)) {
  const parsed = schemas[name as keyof typeof schemas].parse(value)
  const json = JSON.stringify(parsed)
  assertNoIdentifiers(json, FLEET_PUBKEYS)
  await writeFile(`public/data/${name}.json`, `${json}\n`)
}
console.log(
  JSON.stringify(
    {
      researchClosesAdded: mergedResearch,
      since: merged.since,
      peak: results.liquidity.peak,
      total: results.closes.total,
      freeze,
      stat: statMap.get(freeze),
    },
    null,
    2,
  ),
)
