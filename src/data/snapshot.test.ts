import { describe, expect, it } from "vitest"
import { FLEET_PUBKEYS } from "../chain/fleet"
import { rotation } from "../core/rotation"
import { assertNoIdentifiers, schemas } from "./snapshot"

describe("public data boundary", () => {
  it("rejects identifiers but allows fleet keys", () => {
    for (const value of [
      "a".repeat(64),
      "900000x12x1",
      `lnbc${"a".repeat(30)}`,
      `03${"b".repeat(64)}`,
    ])
      expect(() => assertNoIdentifiers(value, FLEET_PUBKEYS)).toThrow()
    expect(() =>
      assertNoIdentifiers([...FLEET_PUBKEYS][0] ?? "", FLEET_PUBKEYS),
    ).not.toThrow()
  })
  it("rejects extra fields in nested rows", () => {
    expect(() =>
      schemas.since.parse({
        from: "",
        to: "",
        closes: [
          {
            day: "",
            node: "zlnd0",
            peer: "",
            btc: 1,
            kind: "force",
            txid: "x",
          },
        ],
        opens: [],
        agree: { chainSpent: 0, ambossGone: 0 },
        unconfirmedGone: 0,
      }),
    ).toThrow()
  })
  it("detects a repeated cycle and a broken order", () => {
    expect(
      rotation(["zlnd0", "zlnd6", "zlnd5", "zlnd1", "zlnd0", "zlnd6"]),
    ).toEqual({ cycle: ["zlnd0", "zlnd6", "zlnd5", "zlnd1"], strict: true })
    expect(rotation(["zlnd0", "zlnd6", "zlnd0", "zlnd5"]).strict).toBe(false)
  })
})
