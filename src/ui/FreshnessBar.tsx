import { dayOf, fmtCount, fmtDate } from "./format"
import type { Model } from "./model"
import { type NODE_COLOR, nodeVar } from "./palette"

const FAN: [keyof typeof NODE_COLOR, number][] = [
  ["zlnd0", 5],
  ["zlnd6", 12.3],
  ["zlnd5", 19.7],
  ["zlnd1", 27],
]

/** A bolt that splits into four lines, one per node in the rotation. */
export function BrandMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path d="M18.5 2 9 15h6.5L13 21h6L23 9h-6.5z" fill="currentColor" />
      {FAN.map(([a, x]) => (
        <g key={a}>
          <path
            d={`M16 21.5 ${x} 28`}
            style={{ stroke: nodeVar(a) }}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <circle cx={x} cy={28.6} r={2.2} style={{ fill: nodeVar(a) }} />
        </g>
      ))}
    </svg>
  )
}

export default function FreshnessBar({ model }: { model: Model }) {
  const { meta } = model
  return (
    <header className="topbar">
      <div className="brand">
        <BrandMark size={30} />
        <span className="brand-name">Fleet Log</span>
      </div>
      <p className="freshness">
        <span className="live-dot" aria-hidden="true" />
        Chain to block{" "}
        <span className="num">{fmtCount(meta.chainTip.height)}</span> ·{" "}
        {fmtDate(dayOf(meta.nowFetchedAt))}
      </p>
    </header>
  )
}
