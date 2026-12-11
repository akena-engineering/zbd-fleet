import { expect, it } from "vitest"
import { closeKind } from "./closeKind"

it("recognizes both commitment markers", () => {
  expect(
    closeKind({ locktime: 0x20a97269, vin: [{ sequence: 0x80d24aa4 }] }),
  ).toBe("force")
  expect(closeKind({ locktime: 0, vin: [{ sequence: 0xffffffff }] })).toBe(
    "cooperative",
  )
  expect(
    closeKind({ locktime: 0x20a97269, vin: [{ sequence: 0xfffffffd }] }),
  ).toBe("cooperative")
})
