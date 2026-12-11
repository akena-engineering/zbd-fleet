import { describe, expect, it } from "vitest"
import { FLEET } from "../chain/fleet"
import { payee } from "./bolt11"

const invoice =
  "lnbc10n1p43vlz3pp5dmqc2z9hzn0e5fy78lskjefy00x4n67c2uxjdrynrwc4we6mmy3shp5vlweuvp6ksx0meu69gjfvtsva2yd5pcdcj62dj0rlcamzv0j8gvqcqzysxqzfvsp5f05tr90a9txx8vpx0anwfh9x0rgtkm27vswqt64srssnds242f2s9qxpqysgqrvcnf7gwfld63wax600dl2p8sttew5nh3edn57v7mqdsvcenld7h6lsc795hc5a99z48hurqa3grejsx0trn2k7nj09wawrllpnzuesqw4gtjt"
describe("payee", () => {
  it("recovers the signer and time", () =>
    expect(payee(invoice)).toEqual({
      pubkey: FLEET.zlnd5.pubkey,
      ts: 1796635729,
    }))
  it("rejects a corrupt checksum", () =>
    expect(() => payee(`${invoice.slice(0, -1)}q`)).toThrow())
})
