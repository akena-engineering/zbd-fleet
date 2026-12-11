import { expect, it } from "vitest"
import { parseAtom } from "./status"

it("classifies status entries", () => {
  const xml = [
    "Scheduled Platform Maintenance",
    "ZBD Routine Maintenance",
    "AWS Outage/Degradation",
  ]
    .map(
      (title) =>
        `<entry><title>${title}</title><published>2026-01-01T00:00:00Z</published></entry>`,
    )
    .join("")
  expect(parseAtom(xml).map((entry) => entry.kind)).toEqual([
    "maintenance",
    "maintenance",
    "incident",
  ])
})
