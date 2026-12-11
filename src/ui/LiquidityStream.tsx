import { type MouseEvent, useMemo, useState } from "react"
import { fmtBtc, fmtCount, fmtDate } from "./format"
import { layersOf, type Model, niceMax, STACK, stackPaths } from "./model"
import { Btc } from "./NodeCard"
import { NODE_COLOR } from "./palette"
import { TipBody, Tooltip, useTooltip } from "./Tooltip"

const W = 1000
const H = 440
const PAD = { top: 40, right: 8, bottom: 64, left: 40 }
const IW = W - PAD.left - PAD.right
const IH = H - PAD.top - PAD.bottom

export default function LiquidityStream({ model }: { model: Model }) {
  const liq = model.liquidity
  const n = liq.days.length
  const layers = useMemo(() => layersOf(liq), [liq])
  const yMax = niceMax(liq.peak.btc * 1.08)
  const paths = useMemo(
    () => stackPaths(layers, liq.freezeIndex, IW, IH, yMax),
    [layers, liq.freezeIndex, yMax],
  )
  const step = niceMax(yMax / 5)
  const ticks = Array.from(
    { length: Math.floor(yMax / step) },
    (_, i) => (i + 1) * step,
  )
  const x = (i: number) => (i / (n - 1)) * IW
  const y = (v: number) => IH - (v / yMax) * IH
  const idx = (day: string) => liq.days.indexOf(day)
  const [hover, setHover] = useState<number | null>(null)
  const tip = useTooltip()

  const years = liq.days
    .map((d, i) => [d, i] as const)
    .filter(([d]) => d.endsWith("-01-01"))
  const peakI = idx(liq.peak.day)
  const fx = x(liq.freezeIndex)
  const last = n - 1

  const legend: [string, number, string][] = [
    ...[...STACK]
      .reverse()
      .map(
        (a) =>
          [a, liq.byNode[a]?.[last] ?? 0, NODE_COLOR[a]] as [
            string,
            number,
            string,
          ],
      ),
    ["Not in rotation", layers.at(-1)?.values[last] ?? 0, "var(--ink-4)"],
  ]
  const legendMax = Math.max(...legend.map(([, v]) => v))

  const onMove = (e: MouseEvent<SVGRectElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const i = Math.round(((e.clientX - r.left) / r.width) * last)
    const k = Math.max(0, Math.min(last, i))
    setHover(k)
    tip.show(
      e,
      <TipBody
        title={`${fmtDate(liq.days[k] ?? "")}${k > liq.freezeIndex ? " · rebuilt" : ""}`}
        rows={[
          ["Fleet", fmtBtc(liq.total[k] ?? 0)],
          ["Channels", fmtCount(liq.channels[k] ?? 0)],
          ...layers.map(
            (l) =>
              [
                l.key === "others" ? "Others" : l.key,
                fmtBtc(l.values[k] ?? 0),
              ] as [string, string],
          ),
        ]}
      />,
    )
  }

  return (
    <div className="stream">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="chart"
        role="img"
        aria-label={`Fleet liquidity per node from ${fmtDate(liq.days[0] ?? "")} to ${fmtDate(liq.days[last] ?? "")}, peak ${fmtBtc(liq.peak.btc)} on ${fmtDate(liq.peak.day)}`}
      >
        <defs>
          <pattern
            id="frost"
            width="7"
            height="7"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="7"
              style={{ stroke: "var(--frost)" }}
              strokeWidth="1.2"
              strokeOpacity="0.45"
            />
          </pattern>
        </defs>
        <g transform={`translate(${PAD.left},${PAD.top})`}>
          {ticks.map((v) => (
            <g key={v}>
              <line x1={0} x2={IW} y1={y(v)} y2={y(v)} className="grid" />
              <text x={-10} y={y(v) + 4} className="axis" textAnchor="end">
                {v}
              </text>
            </g>
          ))}
          <text x={-10} y={-18} className="axis unit" textAnchor="end">
            BTC
          </text>
          {paths.map((p) => (
            <g key={p.key}>
              <path
                d={p.before}
                fill={layers.find((l) => l.key === p.key)?.color}
                fillOpacity={0.9}
                className="layer"
              />
              <path
                d={p.after}
                fill={layers.find((l) => l.key === p.key)?.color}
                fillOpacity={0.5}
                className="layer"
              />
            </g>
          ))}
          <rect x={fx} y={0} width={IW - fx} height={IH} fill="url(#frost)" />
          <line x1={fx} x2={fx} y1={-28} y2={IH} className="freeze-line" />
          <text x={fx - 10} y={-18} className="label strong" textAnchor="end">
            Public map stops {fmtDate(model.meta.gossipFrozenAt)}
          </text>
          <text
            x={fx - 10}
            y={0}
            className="label frost-label"
            textAnchor="end"
          >
            rebuilt from chain and Amboss after
          </text>

          {peakI >= 0 && (
            <g className="peak">
              <line
                x1={x(peakI)}
                x2={x(peakI)}
                y1={y(liq.peak.btc)}
                y2={y(liq.peak.btc) - 22}
              />
              <circle cx={x(peakI)} cy={y(liq.peak.btc)} r={4} />
              <text
                x={x(peakI) - 8}
                y={y(liq.peak.btc) - 28}
                textAnchor="end"
                className="label strong"
              >
                Peak {fmtBtc(liq.peak.btc)}
              </text>
              <text x={x(peakI) + 8} y={y(liq.peak.btc) - 28} className="label">
                {fmtDate(liq.peak.day)}
              </text>
            </g>
          )}

          <line x1={0} x2={IW} y1={IH} y2={IH} className="baseline" />
          {years.map(([d, i]) => (
            <g key={d}>
              <line x1={x(i)} x2={x(i)} y1={IH} y2={IH + 6} className="tick" />
              <text x={x(i) + 6} y={IH + 18} className="axis">
                {d.slice(0, 4)}
              </text>
            </g>
          ))}
          {model.status.map((s) => {
            const i = idx(s.day)
            if (i < 0) return null
            return (
              // biome-ignore lint/a11y/noStaticElementInteractions: hover shows the status-page title
              <g
                key={`${s.day}${s.title}`}
                className={`status-tick ${s.kind}`}
                onMouseMove={(e) =>
                  tip.show(
                    e,
                    <TipBody
                      title={s.title}
                      rows={[
                        ["Status page", fmtDate(s.day)],
                        ["Force closes ± 2 days", String(s.forceClosesPm2d)],
                      ]}
                    />,
                  )
                }
                onMouseLeave={tip.hide}
              >
                <rect
                  x={x(i) - 5}
                  y={IH + 30}
                  width={10}
                  height={24}
                  fill="transparent"
                />
                <line
                  x1={x(i)}
                  x2={x(i)}
                  y1={IH + 36}
                  y2={s.kind === "incident" ? IH + 52 : IH + 46}
                />
              </g>
            )
          })}
          <line x1={84} x2={IW} y1={IH + 44} y2={IH + 44} className="lane" />
          <text x={0} y={IH + 48} className="axis">
            Status page
          </text>

          {hover !== null && (
            <line
              x1={x(hover)}
              x2={x(hover)}
              y1={0}
              y2={IH}
              className="crosshair"
            />
          )}
          {/* biome-ignore lint/a11y/noStaticElementInteractions: pointer crosshair; the numbers are in the readout and tooltips */}
          <rect
            x={0}
            y={0}
            width={IW}
            height={IH}
            fill="transparent"
            onMouseMove={onMove}
            onMouseLeave={() => {
              setHover(null)
              tip.hide()
            }}
          />
        </g>
      </svg>
      <aside className="readout">
        <p className="readout-label">Today</p>
        <div className="readout-big figure">
          ≈ <Btc v={liq.total[last] ?? 0} digits={1} />
        </div>
        <p className="readout-sub">
          across {fmtCount(liq.channels[last] ?? 0)} channels
        </p>
        <ul className="legend">
          {legend.map(([key, v, color]) => (
            <li
              key={key}
              style={{ "--node": color, "--w": v / legendMax } as never}
            >
              <i />
              <span className={key === "Not in rotation" ? undefined : "mono"}>
                {key}
              </span>
              <b className="num">{v.toFixed(2)}</b>
              <span className="legend-bar" />
            </li>
          ))}
        </ul>
        <p className="readout-note">
          Peak {fmtBtc(liq.peak.btc)} · {fmtDate(liq.peak.day)}
        </p>
      </aside>
      <Tooltip bind={tip.bind} />
    </div>
  )
}
