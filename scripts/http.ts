import type { z } from "zod"

let lastRequest = 0
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
async function request(url: string, init?: RequestInit): Promise<string> {
  let error: unknown
  for (let i = 0; i < 6; i++) {
    try {
      await sleep(Math.max(0, 700 - (Date.now() - lastRequest)))
      lastRequest = Date.now()
      const response = await fetch(url, init)
      if (!response.ok) throw new Error(`${response.status} ${url}`)
      const text = await response.text()
      if (text.startsWith("{")) {
        const body: unknown = JSON.parse(text)
        if (typeof body === "object" && body !== null && "errors" in body)
          throw new Error(`GraphQL error: ${text}`)
      }
      return text
    } catch (e) {
      error = e
      if (i < 5) await sleep((3 + 5 * i) * 1000)
    }
  }
  throw error
}
export function getText(url: string): Promise<string> {
  return request(url)
}
export async function getJson<T>(
  url: string,
  schema: z.ZodType<T>,
): Promise<T> {
  return schema.parse(JSON.parse(await request(url)))
}
export async function postJson<T>(
  url: string,
  body: unknown,
  schema: z.ZodType<T>,
): Promise<T> {
  return schema.parse(
    JSON.parse(
      await request(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      }),
    ),
  )
}
