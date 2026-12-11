import { mkdir, writeFile } from "node:fs/promises"
import { getText } from "./http"

await mkdir("cache", { recursive: true })
await writeFile(
  "cache/status.atom",
  await getText("https://status.zbdpay.com/history.atom"),
)
