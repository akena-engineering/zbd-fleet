import type { Alias } from "../chain/fleet"
import { fmtBtc, fmtCount, fmtStamp } from "./format"
import type { Model } from "./model"
import NodeCard from "./NodeCard"
import { type Live, MAX_KNOCKS } from "./useLive"

export type Invoice = { n: number; alias: Alias | null; live: boolean }

/** Card centres across a four-column grid with 24 px gaps at full width,
 * as fractions of the flow's 1000-unit viewBox. */
const X = [118, 373, 627, 882]

/** Dotted branches from the address card to each node card. */
const branch = (x: number) => `M500 0 C500 70 ${x} 50 ${x} 120`

export default function Knock({ model, live }: { model: Model; live: Live }) {
  const { rotation, nodes } = model
  const invoices: Invoice[] = [
    ...rotation.order.map((alias, i) => ({ n: i + 1, alias, live: false })),
    ...live.knocks.flatMap((k, j) =>
      k.rows.map((r, i) => ({
        n: rotation.order.length + j * 4 + i + 1,
        alias: r.alias,
        live: true,
      })),
    ),
  ]
  const byAlias = new Map(nodes.map((n) => [n.alias, n]))
  const cards = rotation.cycle.flatMap((a) => byAlias.get(a) ?? [])
  const lastKnock = live.knocks.at(-1)
  const spent = live.knocks.length >= MAX_KNOCKS

  return (
    <section className="hero" id="knocks">
      <header className="hero-head">
        <div>
          <h1>Invoice routing</h1>
          <p className="hero-sub">
            <span className={rotation.strict ? "status ok" : "status"}>
              {rotation.strict ? "Strict rotation" : "No fixed order"}
            </span>
            {invoices.length} invoices from{" "}
            <span className="mono">zbd@zbd.gg</span> · {rotation.cycle.length}{" "}
            signing nodes
          </p>
        </div>
        <dl className="kpis">
          <div>
            <dt>Fleet</dt>
            <dd className="figure">
              {fmtBtc(model.liquidity.total.at(-1) ?? 0, 1)}
            </dd>
          </div>
          <div>
            <dt>Channels</dt>
            <dd className="figure">
              {fmtCount(model.liquidity.channels.at(-1) ?? 0)}
            </dd>
          </div>
          <div>
            <dt>Partners</dt>
            <dd className="figure">{fmtCount(model.peers.distinctNow)}</dd>
          </div>
        </dl>
      </header>

      <div className="flow">
        <div className="flow-source">
          <span className="flow-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M13.5 2 4 14h7l-1.5 8L19 10h-7z" fill="currentColor" />
            </svg>
          </span>
          <span>
            <b className="mono">zbd@zbd.gg</b>
            <small aria-live="polite">
              {live.knockError
                ? "Request failed · showing the snapshot"
                : lastKnock
                  ? `Last request ${fmtStamp(lastKnock.at)}`
                  : "Lightning address · unpaid 1-sat invoices"}
            </small>
          </span>
          <span className="chip">{invoices.length} invoices</span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={live.knockAgain}
            disabled={live.knocking || spent}
          >
            {live.knocking
              ? "Requesting…"
              : spent
                ? "Limit reached"
                : "Request 4 more"}
          </button>
        </div>
        <svg className="flow-lines" viewBox="0 0 1000 120" aria-hidden="true">
          {X.map((x, i) => (
            <g key={x}>
              <path d={branch(x)} className="flow-path" />
              <circle r="5" className="flow-dot">
                <animateMotion
                  dur="2.8s"
                  begin={`${i * 0.7}s`}
                  repeatCount="indefinite"
                  path={branch(x)}
                />
              </circle>
            </g>
          ))}
        </svg>
        <div className="cards">
          {cards.map((node) => (
            <NodeCard
              key={node.alias}
              node={node}
              invoices={invoices.filter((i) => i.alias === node.alias)}
            />
          ))}
        </div>
        <p className="flow-loop">
          <span className="loop-icon" aria-hidden="true">
            ↻
          </span>
          <span className="mono">{rotation.cycle.join("  →  ")}</span>
        </p>
      </div>
    </section>
  )
}
