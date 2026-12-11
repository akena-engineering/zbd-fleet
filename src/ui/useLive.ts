// The live layer: invoices only when the visitor asks, at most MAX_KNOCKS.
import { useCallback, useRef, useState } from "react"
import { type Knock, knock } from "../chain/live"

export const MAX_KNOCKS = 3

export type Live = {
  knocks: { at: number; rows: Knock[] }[]
  knocking: boolean
  knockError: boolean
  knockAgain: () => void
}

export default function useLive(): Live {
  const [knocks, setKnocks] = useState<Live["knocks"]>([])
  const [knocking, setKnocking] = useState(false)
  const [knockError, setKnockError] = useState(false)
  const busy = useRef(false)

  const knockAgain = useCallback(() => {
    if (busy.current || knocks.length >= MAX_KNOCKS) return
    busy.current = true
    setKnocking(true)
    setKnockError(false)
    knock(4)
      .then((rows) =>
        setKnocks((k) => [...k, { at: Math.floor(Date.now() / 1000), rows }]),
      )
      .catch(() => setKnockError(true))
      .finally(() => {
        busy.current = false
        setKnocking(false)
      })
  }, [knocks.length])

  return { knocks, knocking, knockError, knockAgain }
}
