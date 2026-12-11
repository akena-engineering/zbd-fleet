import type { Alias } from "../chain/fleet"
import { fmtBtc, fmtCount } from "./format"
import type { Model } from "./model"
import { NODE_COLOR } from "./palette"

const FOUR: Alias[] = ["zlnd0", "zlnd6", "zlnd5", "zlnd1"]

function Dots({ nodes }: { nodes: Alias[] }) {
  return (
    <span className="dots4" title={nodes.join(", ")}>
      {FOUR.map((a) => (
        <i
          key={a}
          className={nodes.includes(a) ? "on" : undefined}
          style={{ "--node": NODE_COLOR[a] } as never}
        />
      ))}
    </span>
  )
}

export default function Peers({ model }: { model: Model }) {
  const { peers } = model
  const max = Math.max(...peers.top.map((p) => p.btc))
  return (
    <div className="peers">
      <div>
        <p className="panel-title">On all four nodes</p>
        <ul className="chips">
          {peers.atAllFour.map((p) => (
            <li key={p}>
              <Dots nodes={FOUR} />
              {p}
            </li>
          ))}
        </ul>
        <p className="note">
          {fmtCount(peers.distinctNow)} partners today ·{" "}
          {fmtCount(peers.distinctEver)} since 2019
        </p>
      </div>
      <div>
        <p className="panel-title">Largest by capacity</p>
        <ol className="top-peers">
          {peers.top.map((p) => (
            <li key={p.peer}>
              <span className="peer-name">{p.peer}</span>
              <Dots nodes={p.nodes} />
              <span className="bar">
                <i style={{ width: `${(p.btc / max) * 100}%` }} />
              </span>
              <b className="num">{fmtBtc(p.btc)}</b>
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}
