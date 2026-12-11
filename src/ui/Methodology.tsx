import { fmtCount, fmtDate, fmtStamp } from "./format"
import type { Model } from "./model"

export default function Methodology({ model }: { model: Model }) {
  const { meta, rotation } = model
  return (
    <details className="method" id="method">
      <summary>Methodology and sources</summary>
      <div className="method-grid">
        <div>
          <h3>How the nodes were identified</h3>
          <p>
            ZBD's Lightning Address <span className="mono">zbd@zbd.gg</span>{" "}
            hands out invoices to anyone (LNURL-pay). We requested{" "}
            {rotation.order.length} one-sat invoices on {fmtStamp(rotation.at)}{" "}
            and paid none. Each invoice carries the signature of the node that
            issued it; recovering the public key from that signature names the
            node. The invoices themselves are thrown away. The rotation is an
            observation of these requests, not a claim about how ZBD balances
            load internally.
          </p>
          <p>
            mempool.space lists eight nodes named zlnd0–zlnd8 at the same
            hosting provider. Four signed the invoices; the other four are shown
            as "not in the rotation".
          </p>
          <h3>Closes and how their kind is read</h3>
          <p>
            A force close means one side closed the channel unilaterally, often
            because the peer was offline. Public data does not say which side
            closed. Up to the freeze, the kind comes from Lightning gossip.
            After it, from the closing transaction: a commitment transaction has
            a locktime whose top byte is <span className="mono">0x20</span> and
            an input sequence whose top byte is{" "}
            <span className="mono">0x80</span>; anything else is cooperative.
          </p>
          <h3>Liquidity history</h3>
          <p>
            Daily capacity per node from mempool.space node statistics through
            the freeze, carried forward over missing days. Channels between two
            ZBD nodes are counted once (half to each node). After the freeze the
            series comes from the channel ledger: open channels, minus spends on
            chain, plus new channels from Amboss. Open dates come from the
            funding block, so they are approximate (≈ 1 day).
          </p>
        </div>
        <div>
          <h3>Sources and freshness</h3>
          <ul>
            <li>
              Lightning gossip via mempool.space: nodes, statistics and every
              channel, frozen at {fmtDate(meta.gossipFrozenAt)}.
            </li>
            <li>
              Bitcoin chain via mempool.space Esplora: spends of channels open
              at the freeze, through block {fmtCount(meta.chainTip.height)} (
              {fmtStamp(meta.chainTip.ts)}).
            </li>
            <li>
              Amboss public graph: channels per node now, updated{" "}
              {fmtStamp(meta.nowFetchedAt)}.
            </li>
            <li>
              Invoices from <span className="mono">zbd@zbd.gg</span>, requested{" "}
              {fmtStamp(meta.invoicesAt)}.
            </li>
            <li>
              Status entries from status.zbdpay.com, shown as ticks under the
              liquidity chart.
            </li>
          </ul>
          <h3>What public data cannot show</h3>
          <p>
            Channel balances on each side, routing volume and fees, who started
            a close, and private (unannounced) channels.
          </p>
          <h3>Known limitations</h3>
          <ul>
            {meta.knownLimitations.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
          <h3>Privacy</h3>
          <p>
            The page ships totals per day, year and partner alias. No
            transaction id, channel id, invoice or partner public key is
            published; ZBD's own node keys appear shortened. Snapshots generated{" "}
            {fmtStamp(meta.generatedAt)}.
          </p>
        </div>
      </div>
    </details>
  )
}
