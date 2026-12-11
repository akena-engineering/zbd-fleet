import type { Alias } from "../chain/fleet"
import type { Channel } from "./ledger"
export function peers(
  ledger: Channel[],
  keys: ReadonlyMap<string, string> = new Map(),
  freezeLedger: Channel[] = ledger,
) {
  const all = new Set<string>()
  const group = (channels: Channel[]) => {
    const groups = new Map<
      string,
      { peer: string; btc: number; nodes: Alias[] }
    >()
    for (const c of channels) {
      if (c.nodes.length > 1 || c.peer === "—") continue
      const key = keys.get(c.id) ?? c.peer,
        peer = c.peer || "unnamed node"
      const row = groups.get(key) ?? { peer, btc: 0, nodes: [] }
      row.btc += c.capacity / 1e8
      for (const node of c.nodes)
        if (!row.nodes.includes(node)) row.nodes.push(node)
      groups.set(key, row)
    }
    return [...groups.values()]
  }
  for (const c of ledger)
    if (c.nodes.length === 1 && c.peer !== "—")
      all.add(keys.get(c.id) ?? c.peer)
  const rows = group(
    ledger.filter((c) => c.closeTs === null && c.closeSource !== "chain"),
  )
  const frozen = group(freezeLedger.filter((c) => c.closeTs === null))
  return {
    atAllFour: frozen
      .filter(
        (r) =>
          r.peer !== "unnamed node" &&
          ["zlnd0", "zlnd1", "zlnd5", "zlnd6"].every((n) =>
            r.nodes.includes(n as Alias),
          ),
      )
      .map((r) => r.peer),
    top: rows.sort((a, b) => b.btc - a.btc).slice(0, 12),
    distinctNow: rows.length,
    distinctEver: all.size,
  }
}
