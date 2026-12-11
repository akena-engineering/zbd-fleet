export function heightToTs(height: number, epochs: [number, number][]): number {
  const sorted = [...epochs].sort((a, b) => a[1] - b[1])
  if (!sorted.length) throw new Error("No difficulty epochs")
  const first = sorted[0] as [number, number]
  const last = sorted[sorted.length - 1] as [number, number]
  if (height >= last[1]) return last[0] + (height - last[1]) * 600
  if (height <= first[1]) return first[0] + (height - first[1]) * 600
  for (let i = 1; i < sorted.length; i++) {
    const a = sorted[i - 1] as [number, number],
      b = sorted[i] as [number, number]
    if (height <= b[1])
      return a[0] + ((height - a[1]) / (b[1] - a[1])) * (b[0] - a[0])
  }
  throw new Error("Height outside epochs")
}
