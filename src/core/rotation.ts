import type { Alias } from "../chain/fleet"
export function rotation(order: Alias[]) {
  if (!order.length) return { cycle: [], strict: false }
  const unique = new Set(order)
  const length = unique.size
  const cycle = order.slice(0, length)
  return {
    cycle,
    strict:
      new Set(cycle).size === length &&
      order.every((alias, i) => alias === cycle[i % length]),
  }
}
