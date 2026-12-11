import { describe, expect, it } from "vitest"
import { calmFrom, forceShare, niceMax, stackPaths } from "./model"

describe("stackPaths", () => {
  const layers = [
    { key: "zlnd0" as const, color: "#000", values: [1, 1, 1, 1] },
    { key: "zlnd1" as const, color: "#000", values: [0, 1, 1, 1] },
  ]
  const [a, b] = stackPaths(layers, 2, 30, 10, 2)

  it("stacks the second layer on the first", () => {
    // Layer 2 at day 1 tops out at 2 of yMax 2 → y = 0; its floor is 1 → y = 5.
    expect(b?.before).toContain("L10.0,0.0")
    expect(b?.before).toContain("L10.0,5.0")
  })
  it("splits solid and dashed at the freeze index, touching there", () => {
    expect(a?.before.startsWith("M0.0,5.0L10.0,5.0L20.0,5.0L20.0,10.0")).toBe(
      true,
    )
    expect(a?.after.startsWith("M20.0,5.0L30.0,5.0")).toBe(true)
    expect(a?.before).not.toContain("30.0")
  })
})

describe("closes", () => {
  const years = [
    { year: 2021, cooperative: 119, force: 165, btc: 1 },
    { year: 2023, cooperative: 96, force: 106, btc: 1 },
    { year: 2026, cooperative: 96, force: 3, btc: 1 },
  ]
  it("finds the latest year with half force closes", () => {
    expect(calmFrom(years)?.year).toBe(2023)
    expect(Math.round(forceShare({ cooperative: 96, force: 3 }) * 100)).toBe(3)
  })
  it("rounds an axis top", () => {
    expect(niceMax(19.14)).toBe(20)
    expect(niceMax(165)).toBe(200)
  })
})
