export function closeKind(tx: {
  locktime: number
  vin: { sequence: number }[]
}): "cooperative" | "force" {
  return tx.locktime >>> 24 === 0x20 &&
    (tx.vin[0]?.sequence ?? 0) >>> 24 === 0x80
    ? "force"
    : "cooperative"
}
