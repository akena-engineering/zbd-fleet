export function parseAtom(
  xml: string,
): { day: string; title: string; kind: "maintenance" | "incident" }[] {
  return [...xml.matchAll(/<entry\b[^>]*>([\s\S]*?)<\/entry>/g)].map(
    (match) => {
      const entry = match[1] ?? ""
      const title = (entry.match(/<title[^>]*>([\s\S]*?)<\/title>/)?.[1] ?? "")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
      const day = (
        entry.match(/<published[^>]*>(.*?)<\/published>/)?.[1] ?? ""
      ).slice(0, 10)
      return {
        day,
        title,
        kind: /maintenance/i.test(title)
          ? ("maintenance" as const)
          : ("incident" as const),
      }
    },
  )
}
