// Headless screenshots for visual review and the video storyboard.
// usage: pnpm dev --port 5190, then: pnpm shots [url-suffix ...]
// Writes shots/<name>.png at 1920×1080 (full page) and 390×844, plus
// shots/<tag>-intro-<n>-<scene>.png for every ?intro scene.
import { mkdirSync } from "node:fs"
import { chromium } from "playwright"

const BASE = process.env.BASE ?? "http://localhost:5190/"
const SCENES = [
  "title",
  "who",
  "knocks",
  "stream",
  "calm",
  "frozen",
  "partners",
]
const targets = process.argv.slice(2)
const pages = targets.length ? targets : ["?nolive"]
mkdirSync("shots", { recursive: true })
const browser = await chromium.launch()
for (const [w, h, tag] of [
  [1920, 1080, "desktop"],
  [390, 844, "phone"],
] as const) {
  const page = await browser.newPage({ viewport: { width: w, height: h } })
  for (const suffix of pages) {
    await page.goto(BASE + suffix)
    await page.waitForSelector(".cards")
    await page.waitForTimeout(2500)
    const name = `${tag}-${suffix.replace(/[^a-z0-9-]+/gi, "_") || "home"}`
    await page.screenshot({ path: `shots/${name}.png`, fullPage: true })
    await page.screenshot({ path: `shots/${name}-fold.png` })
    const ids = await page.evaluate(() => {
      const text = document.getElementById("root")?.textContent ?? ""
      return (
        text.match(/[0-9a-f]{64}|\b\d{6,7}x\d+x\d+\b|lnbc[0-9a-z]{20,}/gi) ?? []
      ).length
    })
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    )
    console.error(
      `${name}: ${ids} hex identifiers (txid, channel id, invoice) in the DOM text${overflow ? ", HORIZONTAL OVERFLOW" : ""}`,
    )
  }
  if (tag === "desktop") {
    // Each intro scene once its animation has settled.
    await page.goto(`${BASE}?intro&nolive`)
    await page.waitForSelector(".intro")
    for (const [i, scene] of SCENES.entries()) {
      if (i) await page.keyboard.press("ArrowRight")
      await page.waitForTimeout(6500)
      await page.screenshot({ path: `shots/${tag}-intro-${i}-${scene}.png` })
    }
  }
  await page.close()
}
await browser.close()
