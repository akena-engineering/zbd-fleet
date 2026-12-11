import { type ReactNode, useCallback, useEffect, useState } from "react"
import CloseBars from "./ui/CloseBars"
import FreshnessBar from "./ui/FreshnessBar"
import { fmtBtc, fmtCount, fmtDate, fmtMonth, fmtPct } from "./ui/format"
import Intro from "./ui/Intro"
import Knock from "./ui/Knock"
import LiquidityStream from "./ui/LiquidityStream"
import Methodology from "./ui/Methodology"
import { calmFrom, forceShare, loadModel, type Model } from "./ui/model"
import Peers from "./ui/Peers"
import SinceLedger from "./ui/SinceLedger"
import useLive from "./ui/useLive"

/** One chapter of the page: eyebrow, headline, lede, content, source. A
 * `band` chapter sits on ZBD's night navy instead of the white page. */
function Section({
  id,
  eyebrow,
  title,
  lede,
  source,
  band = false,
  children,
}: {
  id: string
  eyebrow: string
  title: ReactNode
  lede?: ReactNode
  source: ReactNode
  band?: boolean
  children: ReactNode
}) {
  return (
    <section className={band ? "section band" : "section"} id={id}>
      <div className="wrap">
        <header className="section-head">
          <p className="eyebrow">{eyebrow}</p>
          <h2>{title}</h2>
          {lede && <p className="lede">{lede}</p>}
        </header>
        {children}
        <p className="source">{source}</p>
      </div>
    </section>
  )
}

const params = new URLSearchParams(window.location.search)

function Page({ model }: { model: Model }) {
  const live = useLive()
  const { closes, liquidity, since, peers } = model
  const years = closes.byYear
  const from = calmFrom(years)
  const latest = years.at(-1)
  return (
    <>
      <div className="stage">
        <div className="wrap">
          <FreshnessBar model={model} />
          <Knock model={model} live={live} />
        </div>
      </div>

      <Section
        id="liquidity"
        eyebrow="Liquidity"
        title={
          <>
            {fmtBtc(liquidity.total.at(-1) ?? 0, 1)} across{" "}
            {fmtCount(liquidity.channels.at(-1) ?? 0)} channels
          </>
        }
        lede={`Public channel capacity per node since ${fmtMonth((liquidity.days[0] ?? "").slice(0, 7))}.`}
        source="mempool.space Lightning API, Bitcoin chain, Amboss"
      >
        <LiquidityStream model={model} />
      </Section>

      <Section
        id="calm"
        eyebrow="Channel health"
        title={
          <>
            Force closes down from {from && fmtPct(forceShare(from))} to{" "}
            {latest && fmtPct(forceShare(latest))}
          </>
        }
        lede="Share of channel closes that were unilateral, per year."
        source="mempool.space Lightning API, closing transactions"
      >
        <CloseBars model={model} />
      </Section>

      <Section
        id="since"
        eyebrow="Since the public map froze"
        band
        title={
          <>
            {since.closes.length} closes, {since.opens.length} opens since{" "}
            {fmtDate(since.from).slice(0, -5)}
          </>
        }
        lede="The public Lightning map stopped updating. The chain and Amboss fill the gap."
        source={`Bitcoin chain via mempool.space Esplora, Amboss · to ${fmtDate(since.to)}`}
      >
        <SinceLedger model={model} />
      </Section>

      <Section
        id="partners"
        eyebrow="Partners"
        title={<>{peers.atAllFour.length} partners on all four nodes</>}
        source="Open channels, merged ledger"
      >
        <Peers model={model} />
      </Section>

      <div className="wrap">
        <Methodology model={model} />
        <footer className="footer">
          Independent prototype by <a href="https://akena.co">Akena</a> · Public
          Lightning and Bitcoin data · Not affiliated with ZBD.
        </footer>
      </div>
    </>
  )
}

export default function App() {
  const [model, setModel] = useState<Model | null>(null)
  const [error, setError] = useState<string | null>(null)
  // Video intro, opened with ?intro; the page renders underneath.
  const [intro, setIntro] = useState(() => params.has("intro"))
  const endIntro = useCallback(() => setIntro(false), [])

  useEffect(() => {
    loadModel()
      .then(setModel)
      .catch((e: unknown) => setError(String(e)))
  }, [])

  if (error)
    return (
      <div className="page status">Could not load the snapshots: {error}</div>
    )
  if (!model) return <div className="page status">Loading the fleet log…</div>
  return (
    <div className="page">
      {intro && <Intro model={model} onDone={endIntro} />}
      <Page model={model} />
    </div>
  )
}
