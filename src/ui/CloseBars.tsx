import { fmtCount, fmtPct } from "./format"
import { forceShare, type Model } from "./model"
import { TipBody, Tooltip, useTooltip } from "./Tooltip"

const W = 1000
const H = 300
const PAD = { top: 36, bottom: 56 }
const IH = H - PAD.top - PAD.bottom
const BAR = 72

/** Force-close share per year: each pill is 0–100 %, the latest in lime. */
export default function CloseBars({ model }: { model: Model }) {
  const years = model.closes.byYear
  const tip = useTooltip()
  const band = W / years.length
  const last = years.length - 1

  return (
    <div className="calm">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="chart"
        role="img"
        aria-label={`Force-close share per year: ${years.map((r) => `${r.year} ${fmtPct(forceShare(r))}`).join(", ")}`}
      >
        <g transform={`translate(0,${PAD.top})`}>
          {years.map((r, i) => {
            const share = forceShare(r)
            const h = Math.max(6, share * IH)
            const x = i * band + (band - BAR) / 2
            return (
              // biome-ignore lint/a11y/noStaticElementInteractions: hover shows the year's counts
              <g
                key={r.year}
                className={i === last ? "year now" : "year"}
                onMouseMove={(e) =>
                  tip.show(
                    e,
                    <TipBody
                      title={`${r.year}${i === last ? " to date" : ""}`}
                      rows={[
                        ["Force", fmtCount(r.force)],
                        ["Cooperative", fmtCount(r.cooperative)],
                        ["Capacity closed", `${r.btc.toFixed(1)} BTC`],
                      ]}
                    />,
                  )
                }
                onMouseLeave={tip.hide}
              >
                <rect
                  x={x}
                  y={0}
                  width={BAR}
                  height={IH}
                  rx={BAR / 2}
                  className="track"
                />
                <clipPath id={`cap-${r.year}`}>
                  <rect x={x} y={0} width={BAR} height={IH} rx={BAR / 2} />
                </clipPath>
                <rect
                  x={x}
                  y={IH - h}
                  width={BAR}
                  height={h}
                  clipPath={`url(#cap-${r.year})`}
                  className="fill"
                />
                <text
                  x={x + BAR / 2}
                  y={IH - h - 14}
                  textAnchor="middle"
                  className="pct"
                >
                  {fmtPct(share)}
                </text>
                <text
                  x={x + BAR / 2}
                  y={IH + 28}
                  textAnchor="middle"
                  className="yr"
                >
                  {r.year}
                </text>
                <text
                  x={x + BAR / 2}
                  y={IH + 46}
                  textAnchor="middle"
                  className="axis"
                >
                  {fmtCount(r.force)} of {fmtCount(r.force + r.cooperative)}
                </text>
              </g>
            )
          })}
        </g>
      </svg>
      <Tooltip bind={tip.bind} />
    </div>
  )
}
