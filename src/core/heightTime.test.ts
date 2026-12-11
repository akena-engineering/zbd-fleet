import { expect, it } from "vitest"
import { heightToTs } from "./heightTime"

it("interpolates and extrapolates heights", () => {
  expect(
    heightToTs(150, [
      [1000, 100],
      [2000, 200],
    ]),
  ).toBe(1500)
  expect(
    heightToTs(200, [
      [1000, 100],
      [2000, 200],
    ]),
  ).toBe(2000)
  expect(
    heightToTs(201, [
      [1000, 100],
      [2000, 200],
    ]),
  ).toBe(2600)
})
