import { describe, expect, it } from "vitest"
import { fmtBtc, fmtCount, fmtDate, fmtMonth, fmtPct, fmtStamp } from "./format"

describe("format", () => {
  it("formats BTC", () => {
    expect(fmtBtc(12.5234)).toBe("12.52 BTC")
    expect(fmtBtc(0.39)).toBe("0.39 BTC")
    expect(fmtBtc(1.1, 1)).toBe("1.1 BTC")
  })
  it("formats counts and shares", () => {
    expect(fmtCount(1071)).toBe("1,071")
    expect(fmtPct(3 / 99)).toBe("3 %")
    expect(fmtPct(0.524)).toBe("52 %")
  })
  it("formats dates in UTC", () => {
    expect(fmtDate("2026-08-30")).toBe("30 Aug 2026")
    expect(fmtMonth("2023-12")).toBe("Dec 2023")
    expect(fmtDate("2026-09-15")).toBe("15 Sep 2026")
    expect(fmtStamp(1796636959)).toMatch(/^7 Dec 2026, \d\d:\d\d UTC$/)
  })
})
