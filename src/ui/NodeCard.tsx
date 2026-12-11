import { fmtCount } from "./format"
import type { Invoice } from "./Knock"
import type { NodeRow } from "./model"
import { nodeVar } from "./palette"

/** "2.62" with a smaller unit, for the large figures. */
export function Btc({ v, digits = 2 }: { v: number; digits?: number }) {
  return (
    <>
      {v.toFixed(digits)}
      <span className="unit">BTC</span>
    </>
  )
}

/** One production node in the hero flow: the invoices it signed, its size. */
export default function NodeCard({
  node,
  invoices,
}: {
  node: NodeRow
  invoices: Invoice[]
}) {
  return (
    <article
      className="node-card"
      style={{ "--node": nodeVar(node.alias) } as never}
    >
      <header>
        <i className="node-dot" />
        <span className="mono">{node.alias}</span>
      </header>
      <ul className="signed" aria-label="Invoices signed">
        {invoices.map((inv) => (
          <li key={inv.n} className={inv.live ? "live" : undefined}>
            #{inv.n}
          </li>
        ))}
      </ul>
      <div className="node-btc figure">
        <Btc v={node.now.btc} />
      </div>
      <p className="node-sub">{fmtCount(node.now.channels)} channels</p>
    </article>
  )
}
