import { describe, expect, it, vi } from "vitest"
import { knock } from "./live"

const PR =
  "lnbc10n1p43vlz3pp5dmqc2z9hzn0e5fy78lskjefy00x4n67c2uxjdrynrwc4we6mmy3shp5vlweuvp6ksx0meu69gjfvtsva2yd5pcdcj62dj0rlcamzv0j8gvqcqzysxqzfvsp5f05tr90a9txx8vpx0anwfh9x0rgtkm27vswqt64srssnds242f2s9qxpqysgqrvcnf7gwfld63wax600dl2p8sttew5nh3edn57v7mqdsvcenld7h6lsc795hc5a99z48hurqa3grejsx0trn2k7nj09wawrllpnzuesqw4gtjt"

const ok = (body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status: 200 }))

describe("knock", () => {
  it("returns who signed each invoice and nothing else", async () => {
    const fetchFn = vi.fn((url: string | URL | Request) =>
      String(url).includes("lnurlp")
        ? ok({ callback: "https://api.example/cb", minSendable: 1000 })
        : ok({ pr: PR }),
    ) as unknown as typeof fetch
    const rows = await knock(4, fetchFn)
    expect(rows).toHaveLength(4)
    expect(rows.every((r) => r.alias === "zlnd5")).toBe(true)
    const json = JSON.stringify(rows)
    expect(json).not.toMatch(/lnbc/)
    expect(json).not.toMatch(/[0-9a-f]{64}/)
  })

  it("rejects on an HTTP error", async () => {
    const fetchFn = vi.fn(() =>
      Promise.resolve(new Response("", { status: 500 })),
    ) as unknown as typeof fetch
    await expect(knock(4, fetchFn)).rejects.toThrow("HTTP 500")
  })
})
