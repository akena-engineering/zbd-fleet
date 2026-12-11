import { z } from "zod"
import { aliasSchema } from "../../scripts/gossip-schema"

const n = z.number(),
  s = z.string(),
  a = aliasSchema
const pair = z.strictObject({ channels: n, btc: n })
const aliases = z.record(a, z.array(n))
export const schemas = {
  meta: z.strictObject({
    gossipFrozenAt: s,
    chainTip: z.strictObject({ height: n, ts: n }),
    nowFetchedAt: n,
    invoicesAt: n,
    generatedAt: n,
    knownLimitations: z.array(s),
  }),
  nodes: z.array(
    z.strictObject({
      alias: a,
      pubkeyShort: s,
      inRotation: z.boolean(),
      firstSeen: s,
      now: pair,
      atFreeze: pair,
    }),
  ),
  liquidity: z.strictObject({
    days: z.array(s),
    byNode: aliases,
    total: z.array(n),
    channels: z.array(n),
    freezeIndex: n,
    peak: z.strictObject({ day: s, btc: n, channels: n }),
  }),
  closes: z.strictObject({
    byYear: z.array(
      z.strictObject({ year: n, cooperative: n, force: n, btc: n }),
    ),
    byMonth: z.array(z.strictObject({ month: s, cooperative: n, force: n })),
    total: z.strictObject({ channels: n, force: n, btc: n }),
    busiestDay: z.strictObject({ day: s, closes: n, force: n }),
  }),
  since: z.strictObject({
    from: s,
    to: s,
    closes: z.array(
      z.strictObject({
        day: s,
        node: a,
        peer: s,
        btc: n,
        kind: z.enum(["cooperative", "force", "closing"]),
      }),
    ),
    opens: z.array(z.strictObject({ day: s, node: a, peer: s, btc: n })),
    agree: z.strictObject({ chainSpent: n, ambossGone: n }),
    unconfirmedGone: n,
  }),
  peers: z.strictObject({
    atAllFour: z.array(s),
    top: z.array(z.strictObject({ peer: s, btc: n, nodes: z.array(a) })),
    distinctNow: n,
    distinctEver: n,
  }),
  rotation: z.strictObject({
    at: n,
    order: z.array(a),
    cycle: z.array(a),
    strict: z.boolean(),
  }),
  status: z.array(
    z.strictObject({
      day: s,
      title: s,
      kind: z.enum(["maintenance", "incident"]),
      forceClosesPm2d: n,
    }),
  ),
}
export function assertNoIdentifiers(
  json: string,
  allowed: ReadonlySet<string>,
) {
  const scrubbed = json.replace(/[0-9a-f]{66}/gi, (match) =>
    allowed.has(match.toLowerCase()) ? "" : match,
  )
  if (
    /[0-9a-f]{64}/i.test(scrubbed) ||
    /\b\d{6,7}x\d+x\d+\b/i.test(scrubbed) ||
    /lnbc[0-9a-z]{20,}/i.test(scrubbed)
  )
    throw new Error("Identifier in public data")
}
