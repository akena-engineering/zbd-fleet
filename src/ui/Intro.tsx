// Video intro, opened with ?intro. Eight scenes; each plays its animation and
// waits for a click (or Space, Enter, →) before the next, so the editor can
// cut the voice to it. Esc or "Skip intro" opens the page. While a scene
// waits, something keeps moving (pulsing dots, a glowing bar). Canvas 2D for
// the visuals, HTML for the captions. Every number comes from the snapshots.
import { useCallback, useEffect, useRef, useState } from "react"
import type { Alias } from "../chain/fleet"
import { fmtBtc, fmtCount, fmtDate, fmtPct } from "./format"
import {
  calmFrom,
  forceShare,
  type Layer,
  layersOf,
  type Model,
  niceMax,
} from "./model"
import {
  alpha,
  COLORS as BASE_COLORS,
  NODE_COLOR as BASE_NODE_COLOR,
} from "./palette"

// The intro sits on the page's blue stage (styles.css .stage): ZBD navy for
// cards and cut-outs, lighter greys, and ZBD blue lifted so zlnd0 stays
// visible on blue.
const COLORS = {
  ...BASE_COLORS,
  night: "#071373",
  deck: "#071373",
  ink3: "#b4bde8",
  ink4: "#7d88c9",
  coop: "#8592d6",
}
const NODE_COLOR: Record<Alias, string> = {
  ...BASE_NODE_COLOR,
  zlnd0: "#8fa0ff",
}

const SCENES = [
  "title",
  "who",
  "knocks",
  "stream",
  "calm",
  "frozen",
  "partners",
  "outro",
] as const
type Scene = (typeof SCENES)[number]
const FADE_MS = 900
const SANS = "'Inter Tight', system-ui, sans-serif"
const MONO = "'Geist Mono', ui-monospace, monospace"
const FIG = "'Geist', 'Inter Tight', system-ui, sans-serif"
const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven"]
const word = (n: number) => WORDS[n] ?? String(n)
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Seeded PRNG (mulberry32), so the video is the same every run. */
function rng(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const ease = (k: number) => 1 - (1 - k) ** 3
const clamp01 = (k: number) => Math.min(1, Math.max(0, k))
const prog = (t: number, from: number, dur: number) => clamp01((t - from) / dur)
/** 0..1..0 every `period` ms: the idle motion while a scene waits. */
const pulse = (now: number, period = 1400) =>
  0.5 + 0.5 * Math.sin((now / period) * Math.PI * 2)

type Area = { x: number; y: number; w: number; h: number }
type Ctx = CanvasRenderingContext2D

/** The page's blue stage: ZBD blue fading to night, a glow top right. */
function background(ctx: Ctx, w: number, h: number) {
  const base = ctx.createLinearGradient(0, 0, w * 0.18, h)
  base.addColorStop(0, "#0822f5")
  base.addColorStop(0.55, "#0619c4")
  base.addColorStop(1, "#030a52")
  ctx.fillStyle = base
  ctx.fillRect(0, 0, w, h)
  const glow = (x: number, y: number, r: number, color: string) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, color)
    g.addColorStop(1, "rgba(0, 0, 0, 0)")
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  }
  glow(w * 0.8, h * 0.1, w * 0.45, "rgba(70, 110, 255, 0.45)")
  glow(w, h, w * 0.4, "rgba(0, 0, 0, 0.85)")
}

function frostHatch(ctx: Ctx, a: Area, k: number) {
  ctx.save()
  ctx.beginPath()
  ctx.rect(a.x, a.y, a.w, a.h)
  ctx.clip()
  ctx.fillStyle = alpha(COLORS.frost, 0.06 * k)
  ctx.fillRect(a.x, a.y, a.w, a.h)
  ctx.strokeStyle = alpha(COLORS.frost, 0.32 * k)
  ctx.lineWidth = 1.2
  ctx.beginPath()
  for (let x = a.x - a.h; x < a.x + a.w; x += 9) {
    ctx.moveTo(x, a.y + a.h)
    ctx.lineTo(x + a.h, a.y)
  }
  ctx.stroke()
  ctx.restore()
}

/** Stacked areas for days i0..upto (fractional), mapped over i0..i1. */
function stack(
  ctx: Ctx,
  layers: Layer[],
  area: Area,
  yMax: number,
  i0: number,
  i1: number,
  upto: number,
  opacity = 0.9,
) {
  const last = Math.min(i1, Math.floor(upto))
  if (last <= i0) return
  const x = (i: number) => area.x + ((i - i0) / (i1 - i0)) * area.w
  const y = (v: number) => area.y + area.h - (v / yMax) * area.h
  const stride = Math.max(1, Math.floor((i1 - i0) / 900))
  const lo = new Array<number>(i1 + 1).fill(0)
  for (const layer of layers) {
    const hi = lo.map((v, i) => v + (layer.values[i] ?? 0))
    ctx.beginPath()
    ctx.moveTo(x(i0), y(hi[i0] ?? 0))
    for (let i = i0; i <= last; i += stride) ctx.lineTo(x(i), y(hi[i] ?? 0))
    ctx.lineTo(x(last), y(hi[last] ?? 0))
    for (let i = last; i >= i0; i -= stride) ctx.lineTo(x(i), y(lo[i] ?? 0))
    ctx.lineTo(x(i0), y(lo[i0] ?? 0))
    ctx.closePath()
    ctx.fillStyle = alpha(layer.color, opacity)
    ctx.fill()
    for (let i = 0; i < lo.length; i++) lo[i] = hi[i] ?? 0
  }
}

function text(
  ctx: Ctx,
  s: string,
  x: number,
  y: number,
  o: {
    size: number
    color?: string
    weight?: number
    align?: CanvasTextAlign
    mono?: boolean
    fig?: boolean
    alpha?: number
  },
) {
  ctx.globalAlpha = o.alpha ?? 1
  ctx.font = `${o.weight ?? 400} ${o.size}px ${o.mono ? MONO : o.fig ? FIG : SANS}`
  ctx.fillStyle = o.color ?? COLORS.ink
  ctx.textAlign = o.align ?? "left"
  ctx.fillText(s, x, y)
  ctx.globalAlpha = 1
}

function dot(ctx: Ctx, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
}

/** The brand: a bolt that splits into one line per node, ending in dots. */
function bolt(
  ctx: Ctx,
  cx: number,
  top: number,
  s: number,
  k: { bolt: number; fan: number },
  nodes: Alias[],
  now: number,
) {
  ctx.save()
  ctx.globalAlpha = k.bolt
  ctx.translate(cx - 16 * s, top + (1 - k.bolt) * -20)
  ctx.scale(s, s)
  ctx.fillStyle = COLORS.ink
  ctx.fill(new Path2D("M18.5 2 9 15h6.5L13 21h6L23 9h-6.5z"))
  ctx.restore()
  const ox = cx
  const oy = top + 21.5 * s
  nodes.forEach((a, i) => {
    const tx = cx + (i - (nodes.length - 1) / 2) * 7.3 * s * (4 / nodes.length)
    const ty = top + 28.6 * s
    const f = ease(prog(k.fan, i * 0.12, 0.6))
    if (f <= 0) return
    ctx.strokeStyle = NODE_COLOR[a]
    ctx.lineWidth = 1.6 * s
    ctx.lineCap = "round"
    ctx.beginPath()
    ctx.moveTo(ox, oy)
    ctx.lineTo(ox + (tx - ox) * f, oy + (ty - oy) * f)
    ctx.stroke()
    if (f >= 1) {
      const p = pulse(now + i * 300)
      dot(ctx, tx, ty, 2.2 * s * (0.9 + 0.15 * p), NODE_COLOR[a])
    }
  })
}

/** A panel like the page's node cards: ZBD navy, round, no outline. */
function card3(ctx: Ctx, x: number, y: number, w: number, h: number) {
  ctx.save()
  ctx.shadowColor = "rgba(0, 0, 30, 0.55)"
  ctx.shadowBlur = 48
  ctx.shadowOffsetY = 24
  ctx.fillStyle = COLORS.deck
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, 24)
  ctx.fill()
  ctx.restore()
}

type Story = {
  cycle: Alias[]
  order: Alias[]
  layers: Layer[]
  liqMax: number
  firstSeen: { alias: Alias; i: number }[]
  trim: { from: number; to: number; i0: number; i1: number } | null
}

function story(model: Model): Story {
  const liq = model.liquidity
  const layers = layersOf(liq).map((l) =>
    l.key === "others" ? l : { ...l, color: NODE_COLOR[l.key] },
  )
  const idx = (day: string) => liq.days.findIndex((d) => d >= day)
  const firstSeen = model.rotation.cycle
    .map((alias) => ({
      alias,
      i: (liq.byNode[alias] ?? []).findIndex((v) => v > 0),
    }))
    .filter((f) => f.i >= 0)
    .sort((a, b) => a.i - b.i)
  // The 2024 trim: the year's first and last month start, if the data has it.
  const i0 = idx("2024-02-01")
  const i1 = idx("2024-10-01")
  const trim =
    i0 > 0 && i1 > i0
      ? { from: liq.total[i0] ?? 0, to: liq.total[i1] ?? 0, i0, i1 }
      : null
  return {
    cycle: model.rotation.cycle,
    order: model.rotation.order,
    layers,
    liqMax: niceMax(liq.peak.btc * 1.1),
    firstSeen,
    trim,
  }
}

export default function Intro({
  model,
  onDone,
}: {
  model: Model
  onDone: () => void
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const wrap = useRef<HTMLDivElement>(null)
  const [step, setStep] = useState(0)
  const scene = SCENES[step] ?? "outro"
  const sceneRef = useRef<{ scene: Scene; at: number }>({
    scene: "title",
    at: 0,
  })
  const [s] = useState(() => story(model))

  useEffect(() => {
    sceneRef.current = { scene, at: performance.now() }
  }, [scene])

  const last = step === SCENES.length - 1
  const next = useCallback(
    () => setStep((x) => Math.min(x + 1, SCENES.length - 1)),
    [],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onDone()
      else if (e.key === "ArrowRight" || e.key === "Enter" || e.key === " ") {
        e.preventDefault()
        next()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onDone, next])

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      onDone()
      return
    }
    let w = 0
    let h = 0
    const resize = () => {
      const dpr = window.devicePixelRatio || 1
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener("resize", resize)

    const liq = model.liquidity
    const nDays = liq.days.length
    const { closes, since, peers, meta } = model
    const btcOf = new Map(model.nodes.map((x) => [x.alias, x.now.btc]))
    // Seeded jitter for the partner chips, so every take is the same.
    const rand = rng(20261207)
    const jitter = peers.atAllFour.map(() => rand() - 0.5)

    let frame = 0
    const draw = (now: number) => {
      const { scene, at } = sceneRef.current
      const t = now - at
      background(ctx, w, h)
      const padX = Math.max(64, w * 0.08)

      if (scene === "title") {
        // The bolt drops, splits into four lines, the name follows (≈ 2.6 s).
        const size = h * 0.012
        bolt(
          ctx,
          w / 2,
          h * 0.2,
          size,
          { bolt: ease(prog(t, 0, 700)), fan: prog(t, 700, 1300) },
          s.cycle,
          now,
        )
        const k = ease(prog(t, 900, 900))
        text(ctx, "ZBD Fleet Log", w / 2, h * 0.68 + (1 - k) * 16, {
          size: Math.round(h * 0.11),
          weight: 600,
          align: "center",
          alpha: k,
        })
        text(ctx, "Your Lightning fleet, from the outside", w / 2, h * 0.77, {
          size: Math.round(h * 0.032),
          color: COLORS.ink3,
          align: "center",
          alpha: ease(prog(t, 1700, 800)),
        })
      }

      if (scene === "who") {
        // ZBD × AKENA, the node dots circling the ×.
        const k = ease(prog(t, 0, 700))
        const y = h * 0.56
        text(ctx, "ZBD", w / 2 - h * 0.09, y, {
          size: Math.round(h * 0.1),
          weight: 600,
          align: "right",
          alpha: k,
        })
        text(ctx, "AKENA", w / 2 + h * 0.09, y, {
          size: Math.round(h * 0.1),
          weight: 600,
          align: "left",
          alpha: k,
        })
        s.cycle.forEach((a, i) => {
          const ang = now / 1400 + (i / s.cycle.length) * Math.PI * 2
          const r = h * 0.035 * ease(prog(t, 300, 900))
          dot(
            ctx,
            w / 2 + Math.cos(ang) * r,
            y - h * 0.035 + Math.sin(ang) * r,
            h * 0.008,
            NODE_COLOR[a],
          )
        })
      }

      if (scene === "knocks") {
        // Invoices fly from zbd@zbd.gg to the node that signed each one.
        const n = s.cycle.length
        const gap = 24
        const cw = Math.min(360, (w - 2 * padX - gap * (n - 1)) / n)
        const ch = h * 0.24
        const x0 = (w - (cw * n + gap * (n - 1))) / 2
        const cy = h * 0.537
        const card = (i: number) => ({ x: x0 + i * (cw + gap), y: cy })
        const origin = { x: w / 2, y: h * 0.337 }
        const appear = ease(prog(t, 0, 500))
        // The source pill.
        ctx.globalAlpha = appear
        card3(ctx, origin.x - 130, origin.y - 30, 260, 60)
        ctx.globalAlpha = 1
        text(ctx, "zbd@zbd.gg", origin.x, origin.y + 7, {
          size: 20,
          mono: true,
          align: "center",
          alpha: appear,
        })
        // Arrival times: four slow, then the rest fast.
        const arrive = s.order.map((_, i) =>
          i < n
            ? 600 + i * 520 + 700
            : 600 + n * 520 + 700 + (i - n) * 180 + 420,
        )
        const landed: number[][] = s.cycle.map(() => [])
        s.order.forEach((a, i) => {
          const ci = s.cycle.indexOf(a)
          const dur = i < n ? 700 : 420
          const f = prog(t, (arrive[i] ?? 0) - dur, dur)
          if (f <= 0 || ci < 0) return
          const c = card(ci)
          const tx = c.x + cw / 2
          const ty = c.y + 34
          if (f >= 1) {
            landed[ci]?.push(i + 1)
            return
          }
          const e = ease(f)
          const px = origin.x + (tx - origin.x) * e
          const py =
            origin.y +
            30 +
            (ty - origin.y - 30) * e -
            Math.sin(e * Math.PI) * 60
          // An envelope: a small card in the node's colour.
          ctx.fillStyle = NODE_COLOR[a]
          ctx.beginPath()
          ctx.roundRect(px - 16, py - 11, 32, 22, 4)
          ctx.fill()
          ctx.strokeStyle = COLORS.night
          ctx.lineWidth = 1.5
          ctx.beginPath()
          ctx.moveTo(px - 16, py - 10)
          ctx.lineTo(px, py + 2)
          ctx.lineTo(px + 16, py - 10)
          ctx.stroke()
        })
        s.cycle.forEach((a, i) => {
          const c = card(i)
          const k = ease(prog(t, 150 + i * 120, 500))
          ctx.globalAlpha = k
          card3(ctx, c.x, c.y, cw, ch)
          ctx.globalAlpha = 1
          text(ctx, a, c.x + 24, c.y + ch - 28, {
            size: 24,
            mono: true,
            weight: 500,
            alpha: k,
            color: COLORS.ink2,
          })
          // The node's BTC today counts up as the card lands, as on the page.
          const btc = (btcOf.get(a) ?? 0) * ease(prog(t, 400 + i * 120, 1400))
          ctx.font = `500 52px ${FIG}`
          const bw = ctx.measureText(btc.toFixed(2)).width
          text(ctx, btc.toFixed(2), c.x + 24, c.y + ch - 72, {
            size: 52,
            fig: true,
            weight: 500,
            alpha: k,
          })
          text(ctx, "BTC", c.x + 30 + bw, c.y + ch - 72, {
            size: 24,
            fig: true,
            weight: 500,
            color: COLORS.ink3,
            alpha: k,
          })
          const got = landed[i] ?? []
          got.forEach((num, j) => {
            const p = j === got.length - 1 ? pulse(now) : 0
            const tx = c.x + 24 + j * 56
            const ty = c.y + 26
            // A filled pill in the node's colour, as on the page.
            ctx.fillStyle = NODE_COLOR[a]
            ctx.globalAlpha = 0.85 + 0.15 * p
            ctx.beginPath()
            ctx.roundRect(tx, ty, 50, 30, 15)
            ctx.fill()
            ctx.globalAlpha = 1
            text(ctx, `#${num}`, tx + 25, ty + 21, {
              size: 15,
              weight: 600,
              align: "center",
              color: "#0a0a0c",
            })
          })
        })
      }

      if (scene === "stream" || scene === "frozen") {
        const isStream = scene === "stream"
        const area: Area = {
          x: padX,
          y: h * (isStream ? 0.32 : 0.34),
          w: w - 2 * padX,
          h: h * (isStream ? 0.5 : 0.38),
        }
        // The frozen scene zooms into the last year and a quarter.
        const i0 = isStream ? 0 : Math.max(0, liq.freezeIndex - 300)
        const i1 = nDays - 1
        const yMax = isStream
          ? s.liqMax
          : niceMax(Math.max(...liq.total.slice(i0)) * 1.15)
        const xOf = (i: number) => area.x + ((i - i0) / (i1 - i0)) * area.w
        const yOf = (v: number) => area.y + area.h - (v / yMax) * area.h
        // Axis
        ctx.strokeStyle = alpha(COLORS.frost, 0.18)
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(area.x, area.y + area.h)
        ctx.lineTo(area.x + area.w, area.y + area.h)
        ctx.stroke()
        liq.days.forEach((d, i) => {
          if (i < i0) return
          const yearTick = isStream && d.endsWith("-01-01")
          const monthTick = !isStream && d.endsWith("-01")
          if (!yearTick && !monthTick) return
          text(
            ctx,
            yearTick ? d.slice(0, 4) : (fmtDate(d).split(" ")[1] ?? ""),
            xOf(i),
            area.y + area.h + 30,
            { size: 16, mono: true, color: COLORS.ink3, align: "center" },
          )
        })

        if (isStream) {
          // Grows left to right in 5 s; each node is named as it joins.
          const upto = ease(prog(t, 200, 5000)) * i1
          stack(ctx, s.layers, area, yMax, i0, i1, upto)
          for (const f of s.firstSeen) {
            if (upto < f.i) continue
            const k = ease(prog(upto, f.i, 120))
            const v = liq.byNode[f.alias]?.[f.i + 60] ?? 0
            dot(ctx, xOf(f.i), area.y + area.h - 10, 6, NODE_COLOR[f.alias])
            text(
              ctx,
              `${f.alias} joins`,
              xOf(f.i) + 12,
              area.y + area.h - 4 - Math.min(v / yMax, 0.1) * area.h,
              {
                size: 16,
                mono: true,
                color: NODE_COLOR[f.alias],
                alpha: k * (1 - prog(upto, f.i + 500, 200)),
              },
            )
          }
          const pk = liq.days.indexOf(liq.peak.day)
          if (pk >= 0 && upto >= pk) {
            const k = ease(prog(upto, pk, 60))
            const px = xOf(pk)
            const py = yOf(liq.peak.btc)
            ctx.strokeStyle = COLORS.ink
            ctx.lineWidth = 2.5
            ctx.fillStyle = COLORS.night
            ctx.beginPath()
            ctx.arc(px, py, 6 + 4 * (1 - k), 0, Math.PI * 2)
            ctx.fill()
            ctx.stroke()
            text(ctx, `Peak ${fmtBtc(liq.peak.btc)}`, px, py - 44, {
              size: 26,
              weight: 600,
              align: "center",
              alpha: k,
            })
            text(ctx, fmtDate(liq.peak.day), px, py - 18, {
              size: 18,
              color: COLORS.ink3,
              align: "center",
              alpha: k,
            })
          }
          if (s.trim && upto >= s.trim.i1) {
            const k = ease(prog(upto, s.trim.i1, 80))
            const mx = (xOf(s.trim.i0) + xOf(s.trim.i1)) / 2
            text(
              ctx,
              `2024: ${s.trim.from.toFixed(1)} → ${s.trim.to.toFixed(1)} BTC`,
              mx + 40,
              yOf(s.trim.from) + 40,
              { size: 18, mono: true, color: COLORS.ink2, alpha: k },
            )
            text(
              ctx,
              "mostly cooperative closes",
              mx + 40,
              yOf(s.trim.from) + 64,
              {
                size: 16,
                color: COLORS.ink3,
                alpha: k,
              },
            )
          }
          if (upto >= i1) {
            const k = ease(prog(t, 5300, 600))
            const p = pulse(now)
            dot(ctx, xOf(i1), yOf(liq.total[i1] ?? 0), 6 + 2 * p, COLORS.ink)
            // Above the highest point under the label, so no spike crosses it.
            const under = Math.max(
              ...liq.total.slice(Math.floor(i1 - (i1 - i0) * 0.12)),
            )
            const ly = Math.min(yOf(liq.total[i1] ?? 0), yOf(under)) - 24
            text(
              ctx,
              `Today ≈ ${fmtBtc(liq.total[i1] ?? 0, 1)}`,
              xOf(i1),
              ly - 26,
              {
                size: 26,
                weight: 600,
                align: "right",
                alpha: k,
              },
            )
            text(
              ctx,
              `${fmtCount(liq.channels[i1] ?? 0)} channels`,
              xOf(i1),
              ly,
              {
                size: 18,
                color: COLORS.ink3,
                align: "right",
                alpha: k,
              },
            )
          }
        } else {
          // The map freezes; the chain fills the gap; events drop in.
          const fx = xOf(liq.freezeIndex)
          stack(ctx, s.layers, area, yMax, i0, i1, liq.freezeIndex, 0.9)
          const fill = ease(prog(t, 1400, 2600))
          ctx.save()
          ctx.beginPath()
          ctx.rect(fx, 0, (area.x + area.w - fx) * fill + 1, h)
          ctx.clip()
          stack(ctx, s.layers, area, yMax, i0, i1, i1, 0.55)
          ctx.restore()
          const frost = ease(prog(t, 200, 900))
          frostHatch(
            ctx,
            { x: fx, y: area.y - 20, w: area.x + area.w - fx, h: area.h + 20 },
            frost,
          )
          ctx.strokeStyle = alpha(COLORS.frost, 0.8 * frost)
          ctx.setLineDash([6, 6])
          ctx.beginPath()
          ctx.moveTo(fx, area.y - 40)
          ctx.lineTo(fx, area.y + area.h)
          ctx.stroke()
          ctx.setLineDash([])
          text(ctx, "public map stops here", fx - 14, area.y - 26, {
            size: 20,
            color: COLORS.frost,
            align: "right",
            alpha: frost,
          })
          text(ctx, fmtDate(meta.gossipFrozenAt), fx - 14, area.y - 2, {
            size: 16,
            mono: true,
            color: COLORS.ink3,
            align: "right",
            alpha: frost,
          })
          // Blocks tick in up to the chain tip.
          const days = nDays - 1 - liq.freezeIndex
          const h0 = meta.chainTip.height - days * 144
          const height = Math.round(h0 + (meta.chainTip.height - h0) * fill)
          if (fill > 0)
            text(
              ctx,
              `Bitcoin block ${fmtCount(height)}`,
              area.x + area.w,
              area.y - 26,
              {
                size: 20,
                mono: true,
                color: COLORS.ink2,
                align: "right",
              },
            )
          // Events: opens above the lane, closes below, in date order.
          const lane = area.y + area.h + 84
          ctx.strokeStyle = alpha(COLORS.frost, 0.18)
          ctx.beginPath()
          ctx.moveTo(fx, lane)
          ctx.lineTo(area.x + area.w, lane)
          ctx.stroke()
          text(ctx, "opens", fx - 14, lane - 10, {
            size: 15,
            color: COLORS.ink3,
            align: "right",
          })
          text(ctx, "closes", fx - 14, lane + 22, {
            size: 15,
            color: COLORS.ink3,
            align: "right",
          })
          const events = [
            ...since.opens.map((o) => ({ ...o, kind: "open" as const })),
            ...since.closes,
          ].sort((a, b) => a.day.localeCompare(b.day))
          const stackAt = new Map<string, number>()
          events.forEach((e, k) => {
            const i = liq.days.indexOf(e.day)
            if (i < 0) return
            const key = `${e.day}${e.kind === "open"}`
            const level = stackAt.get(key) ?? 0
            stackAt.set(key, level + 1)
            const f = ease(prog(t, 1400 + (k / events.length) * 2600, 380))
            if (f <= 0) return
            const x = xOf(i)
            const up = e.kind === "open"
            const ty = up ? lane - 14 - level * 16 : lane + 14 + level * 16
            const y = ty + (up ? -1 : 1) * (1 - f) * 40
            ctx.globalAlpha = f
            if (up) dot(ctx, x, y, 6, NODE_COLOR[e.node])
            else {
              ctx.strokeStyle =
                e.kind === "force" ? COLORS.force : NODE_COLOR[e.node]
              ctx.lineWidth = 2.5
              ctx.beginPath()
              ctx.arc(x, y, 5.5, 0, Math.PI * 2)
              ctx.stroke()
            }
            ctx.globalAlpha = 1
          })
          // The agreement badge.
          const b = ease(prog(t, 4400, 500))
          if (b > 0) {
            const bx = area.x
            const by = lane + 8
            const label = `${since.agree.chainSpent} / ${since.agree.ambossGone} agree`
            ctx.globalAlpha = b
            ctx.fillStyle = "rgba(149, 235, 39, 0.1)"
            ctx.strokeStyle = alpha("#95eb27", 0.5 + 0.3 * pulse(now))
            ctx.lineWidth = 1.5
            ctx.beginPath()
            ctx.roundRect(bx, by - 34, 260, 52, 12)
            ctx.fill()
            ctx.stroke()
            ctx.globalAlpha = 1
            text(ctx, `✓ ${label}`, bx + 130, by - 1, {
              size: 22,
              mono: true,
              align: "center",
              color: "#95eb27",
              alpha: b,
            })
          }
        }
      }

      if (scene === "calm") {
        // One capsule per year, as on the page: each fills to its force
        // share (0–100 %): 2020–2023 over 0–1800 ms, 2024–2026 over 2000–3400 ms;
        // this year's, in lime, glows after that.
        const years = closes.byYear
        const area: Area = {
          x: padX,
          y: h * 0.34,
          w: w - 2 * padX,
          h: h * 0.44,
        }
        const band = area.w / years.length
        const bw = Math.min(104, band * 0.46)
        const base = area.y + area.h
        years.forEach((r, i) => {
          const k = ease(prog(t, i < 4 ? i * 400 : 2000 + (i - 4) * 400, 600))
          const x = area.x + i * band + (band - bw) / 2
          const cx = x + bw / 2
          const isLast = i === years.length - 1
          const share = forceShare(r)
          const fh = Math.max(10, share * area.h) * k
          ctx.fillStyle = "rgba(255, 255, 255, 0.08)"
          ctx.beginPath()
          ctx.roundRect(x, area.y, bw, area.h, bw / 2)
          ctx.fill()
          ctx.save()
          ctx.clip()
          if (isLast && t > 3400) {
            ctx.shadowColor = alpha(COLORS.frost, 0.6)
            ctx.shadowBlur = 16 + 12 * pulse(now)
          }
          ctx.fillStyle = isLast ? "#b6fb48" : COLORS.ink
          ctx.fillRect(x, base - fh, bw, fh)
          ctx.restore()
          text(ctx, fmtPct(share), cx, base - fh - 18, {
            size: 32,
            fig: true,
            weight: 700,
            align: "center",
            alpha: k,
          })
          text(ctx, String(r.year), cx, base + 42, {
            size: 22,
            weight: 600,
            align: "center",
            color: isLast ? COLORS.ink : COLORS.ink2,
          })
          text(
            ctx,
            `${fmtCount(r.force)} of ${fmtCount(r.force + r.cooperative)}`,
            cx,
            base + 70,
            { size: 16, mono: true, align: "center", color: COLORS.ink3 },
          )
        })
      }

      if (scene === "partners") {
        // Four node dots; each partner chip connects to all four.
        const n = s.cycle.length
        const nodeY = h * 0.36
        const nx = (i: number) => w / 2 + (i - (n - 1) / 2) * 180
        const list = peers.atAllFour
        const chipY = h * 0.7
        ctx.font = `400 18px ${SANS}`
        const widths = list.map((p) => ctx.measureText(p).width + 40)
        const gapX = 16
        const rowW =
          widths.reduce((a, b) => a + b, 0) + gapX * (list.length - 1)
        const lefts = widths.map(
          (_, j) =>
            (w - rowW) / 2 +
            widths.slice(0, j).reduce((a, b) => a + b, 0) +
            gapX * j,
        )
        const chipX = (j: number) => (lefts[j] ?? 0) + (widths[j] ?? 0) / 2
        list.forEach((p, j) => {
          const k = ease(prog(t, 500 + j * 260, 600))
          const x = chipX(j)
          const cw = widths[j] ?? 0
          const y = chipY + (jitter[j] ?? 0) * 30
          s.cycle.forEach((a, i) => {
            ctx.strokeStyle = alpha(NODE_COLOR[a], 0.55 * k)
            ctx.lineWidth = 1.5
            ctx.beginPath()
            ctx.moveTo(nx(i), nodeY + 16)
            ctx.lineTo(
              nx(i) + (x - nx(i)) * k,
              nodeY + 16 + (y - 22 - nodeY - 16) * k,
            )
            ctx.stroke()
          })
          ctx.globalAlpha = k
          ctx.fillStyle = COLORS.deck
          ctx.strokeStyle = alpha(COLORS.frost, 0.2)
          ctx.lineWidth = 1
          ctx.beginPath()
          ctx.roundRect(x - cw / 2, y - 22, cw, 44, 10)
          ctx.fill()
          ctx.stroke()
          ctx.globalAlpha = 1
          ctx.save()
          ctx.beginPath()
          ctx.rect(x - cw / 2 + 12, y - 22, cw - 24, 44)
          ctx.clip()
          text(ctx, p, x, y + 7, { size: 18, align: "center", alpha: k })
          ctx.restore()
        })
        s.cycle.forEach((a, i) => {
          const k = ease(prog(t, i * 100, 500))
          const p = pulse(now + i * 250)
          dot(ctx, nx(i), nodeY, (14 + 2 * p) * k, NODE_COLOR[a])
          text(ctx, a, nx(i), nodeY - 30, {
            size: 20,
            mono: true,
            align: "center",
            alpha: k,
            color: COLORS.ink2,
          })
        })
      }

      if (scene === "outro") {
        const fade = clamp01(t / FADE_MS)
        if (wrap.current) wrap.current.style.opacity = String(1 - fade)
        if (fade >= 1) {
          onDone()
          return
        }
      }
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener("resize", resize)
    }
  }, [s, model, onDone])

  const years = model.closes.byYear
  const from = calmFrom(years)
  const latest = years.at(-1)
  const n = s.cycle.length
  const captions: Record<Scene, { kicker: string; text: string } | null> = {
    title: null,
    who: {
      kicker: "Made by Akena for ZBD",
      text: "Your Lightning fleet's logbook, from public data only.",
    },
    knocks: {
      kicker: "Four knocks",
      text: `${cap(word(n))} invoices, ${word(n)} different nodes. ${s.order.length} of ${s.order.length} follow the same rotation.`,
    },
    stream: {
      kicker: "Six years of liquidity",
      text: `${cap(word(n))} nodes have carried ZBD's liquidity since ${model.liquidity.days[0]?.slice(0, 4) ?? ""}.`,
    },
    calm: {
      kicker: "The fleet got calmer",
      text:
        from && latest
          ? `Force closes: ${fmtPct(forceShare(from))} of closes in ${from.year}, ${fmtPct(forceShare(latest))} in ${latest.year}.`
          : "Force closes, year by year.",
    },
    frozen: {
      kicker: "Since the public map froze",
      text: `${model.since.closes.length} closes and ${model.since.opens.length} opens, rebuilt from Bitcoin itself. Two sources agree on each one.`,
    },
    partners: {
      kicker: "Partners",
      text: `${cap(word(model.peers.atAllFour.length))} partners connect to all ${word(n)} nodes.`,
    },
    outro: null,
  }
  const c = captions[scene]

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: Space, Enter and → advance from the keyboard
    // biome-ignore lint/a11y/noStaticElementInteractions: a click anywhere advances the intro
    <div className="intro" ref={wrap} onClick={next}>
      <canvas ref={ref} />
      {c && (
        <div className="intro-caption" key={scene}>
          <div className="kicker">{c.kicker}</div>
          <div className="text">{c.text}</div>
        </div>
      )}
      {!last && (
        <div className="intro-hint" aria-live="polite">
          <span className="dots" aria-hidden="true">
            {SCENES.map((x, i) => (
              <i key={x} className={i <= step ? "on" : undefined} />
            ))}
          </span>
          Click to continue
        </div>
      )}
      <button
        type="button"
        className="intro-skip"
        onClick={(e) => {
          e.stopPropagation()
          onDone()
        }}
      >
        Skip intro
      </button>
    </div>
  )
}
