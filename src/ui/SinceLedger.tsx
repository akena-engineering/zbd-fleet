import { fmtBtc, fmtCount, fmtDate, fmtMonth } from "./format"
import type { Model } from "./model"
import { NODE_COLOR } from "./palette"

type Row = {
  day: string
  node: keyof typeof NODE_COLOR
  peer: string
  btc: number
  kind: "open" | "cooperative" | "force" | "closing"
}

const KIND_LABEL: Record<Row["kind"], string> = {
  open: "Opened",
  cooperative: "Closed, cooperative",
  force: "Closed, force",
  closing: "Closing (in mempool)",
}

const DAY_MS = 86_400_000
const t = (day: string) => Date.parse(`${day}T00:00:00Z`)

export default function SinceLedger({ model }: { model: Model }) {
  const { since } = model
  const rows: Row[] = [
    ...since.closes.map((c) => ({ ...c })),
    ...since.opens.map((o) => ({ ...o, kind: "open" as const })),
  ].sort((a, b) => b.day.localeCompare(a.day) || b.btc - a.btc)
  const closes = since.closes
  const coop = closes.filter((c) => c.kind === "cooperative").length
  const force = closes.filter((c) => c.kind === "force").length
  const sum = (xs: { btc: number }[]) => xs.reduce((s, x) => s + x.btc, 0)
  const span = Math.max(1, (t(since.to) - t(since.from)) / DAY_MS)
  const pos = (day: string) => ((t(day) - t(since.from)) / DAY_MS / span) * 100
  const agree = since.agree.chainSpent === since.agree.ambossGone
  const months = Array.from(
    new Set(
      Array.from({ length: Math.ceil(span) }, (_, i) =>
        new Date(t(since.from) + i * DAY_MS).toISOString().slice(0, 7),
      ),
    ),
  ).slice(1)

  return (
    <div className="since">
      <div className="since-summary">
        <dl className="since-stats">
          <div>
            <dt>Closes</dt>
            <dd className="figure">{fmtCount(closes.length)}</dd>
            <dd className="muted">
              {coop} cooperative · {force} force · {fmtBtc(sum(closes))}
            </dd>
          </div>
          <div>
            <dt>Opens</dt>
            <dd className="figure">{fmtCount(since.opens.length)}</dd>
            <dd className="muted">{fmtBtc(sum(since.opens))}</dd>
          </div>
        </dl>
        <p className={`agree ${agree ? "ok" : ""}`}>
          <i aria-hidden="true">{agree ? "✓" : "≠"}</i>
          Chain and Amboss agree
          <b className="num">
            {since.agree.chainSpent} / {since.agree.ambossGone}
          </b>
        </p>
      </div>

      <div className="since-main">
        <div className="timeline" aria-hidden="true">
          <span className="tl-label tl-up">Opens</span>
          <span className="tl-label tl-down">Closes</span>
          <div className="tl-track">
            {months.map((m) => (
              <span
                key={m}
                className="tl-month"
                style={{ left: `${pos(`${m}-01`)}%` }}
              >
                {fmtMonth(m).slice(0, 3)}
              </span>
            ))}
            {rows.map((r, i) => (
              <i
                // biome-ignore lint/suspicious/noArrayIndexKey: static rows
                key={i}
                className={`tl-dot ${r.kind}`}
                style={
                  {
                    left: `${pos(r.day)}%`,
                    "--node": NODE_COLOR[r.node],
                    "--stack": rows
                      .slice(i + 1)
                      .filter(
                        (o) =>
                          o.day === r.day &&
                          (o.kind === "open") === (r.kind === "open"),
                      ).length,
                  } as never
                }
              />
            ))}
          </div>
        </div>
        <div className="table-wrap">
          <table className="ledger">
            <thead>
              <tr>
                <th>Date</th>
                <th>Event</th>
                <th>Node</th>
                <th>Partner</th>
                <th className="r">Capacity</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: static rows
                <tr key={i} className={r.kind}>
                  <td className="num">{fmtDate(r.day)}</td>
                  <td>
                    <span className={`kind kind-${r.kind}`}>
                      <i />
                      {KIND_LABEL[r.kind]}
                    </span>
                  </td>
                  <td>
                    <span
                      className="node-chip"
                      style={{ "--node": NODE_COLOR[r.node] } as never}
                    >
                      <i />
                      {r.node}
                    </span>
                  </td>
                  <td
                    className={
                      r.peer === "—" || r.peer === "unnamed node"
                        ? "muted"
                        : undefined
                    }
                  >
                    {r.peer}
                  </td>
                  <td className="num r">{fmtBtc(r.btc, 4)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
