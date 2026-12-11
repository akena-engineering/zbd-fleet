// Loads the anonymous snapshots and shapes them for the charts.
import type { z } from "zod"
import type { Alias } from "../chain/fleet"
import { schemas } from "../data/snapshot"
import { NODE_COLOR } from "./palette"

type Schemas = typeof schemas
export type Model = { [K in keyof Schemas]: z.infer<Schemas[K]> }
export type Liquidity = Model["liquidity"]
export type NodeRow = Model["nodes"][number]
export type YearRow = Model["closes"]["byYear"][number]

async function get<K extends keyof Schemas>(name: K) {
  const res = await fetch(`/data/${name}.json`)
  if (!res.ok) throw new Error(`${name}.json: HTTP ${res.status}`)
  return schemas[name].parse(await res.json()) as Model[K]
}

export async function loadModel(): Promise<Model> {
  const [meta, nodes, liquidity, closes, since, peers, rotation, status] =
    await Promise.all([
      get("meta"),
      get("nodes"),
      get("liquidity"),
      get("closes"),
      get("since"),
      get("peers"),
      get("rotation"),
      get("status"),
    ])
  return { meta, nodes, liquidity, closes, since, peers, rotation, status }
}

/** Production nodes, bottom of the stack first: the order they joined. */
export const STACK: Alias[] = ["zlnd0", "zlnd1", "zlnd5", "zlnd6"]
const SMALL: Alias[] = ["zlnd3", "zlnd4", "zlnd7", "zlnd8"]

export type Layer = { key: Alias | "others"; color: string; values: number[] }

export function layersOf(liq: Liquidity): Layer[] {
  const of = (a: Alias) => liq.byNode[a] ?? []
  const others = liq.days.map((_, i) =>
    SMALL.reduce((sum, a) => sum + (of(a)[i] ?? 0), 0),
  )
  return [
    ...STACK.map((a) => ({ key: a, color: NODE_COLOR[a], values: of(a) })),
    { key: "others" as const, color: NODE_COLOR.zlnd3, values: others },
  ]
}

export type StackPath = { key: Layer["key"]; before: string; after: string }

/**
 * Stacked areas over a w × h box, one per layer. Each layer splits at
 * `freezeIndex`: `before` is the gossip history, `after` the stretch rebuilt
 * from the chain and Amboss (both include the freeze day, so they touch).
 */
export function stackPaths(
  layers: Layer[],
  freezeIndex: number,
  w: number,
  h: number,
  yMax: number,
): StackPath[] {
  const n = layers[0]?.values.length ?? 0
  const x = (i: number) => (n > 1 ? (i / (n - 1)) * w : 0).toFixed(1)
  const y = (v: number) => (h - (v / yMax) * h).toFixed(1)
  const base = new Array<number>(n).fill(0)
  return layers.map((layer) => {
    const lo = [...base]
    layer.values.forEach((v, i) => {
      base[i] = (base[i] ?? 0) + v
    })
    const hi = [...base]
    const area = (i0: number, i1: number) => {
      if (i1 < i0) return ""
      let d = `M${x(i0)},${y(hi[i0] ?? 0)}`
      for (let i = i0 + 1; i <= i1; i++) d += `L${x(i)},${y(hi[i] ?? 0)}`
      for (let i = i1; i >= i0; i--) d += `L${x(i)},${y(lo[i] ?? 0)}`
      return `${d}Z`
    }
    return {
      key: layer.key,
      before: area(0, Math.min(freezeIndex, n - 1)),
      after: area(freezeIndex, n - 1),
    }
  })
}

/** A share of force closes, 0–1. */
export const forceShare = (r: { cooperative: number; force: number }) =>
  r.force / Math.max(1, r.cooperative + r.force)

/** The latest year where at least half the closes were force closes. */
export function calmFrom(years: YearRow[]): YearRow | undefined {
  return (
    years.findLast((y) => forceShare(y) >= 0.5) ??
    years.reduce<YearRow | undefined>(
      (m, y) => (!m || forceShare(y) > forceShare(m) ? y : m),
      undefined,
    )
  )
}

/** A round axis top above `v`: 1, 2 or 5 × 10^k steps. */
export function niceMax(v: number): number {
  const p = 10 ** Math.floor(Math.log10(Math.max(v, 1e-9)))
  const step = [1, 2, 2.5, 5, 10].find((s) => s * p >= v) ?? 10
  return step * p
}
