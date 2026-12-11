import { mkdir, readFile, writeFile } from "node:fs/promises"
import type { z } from "zod"
export async function readCache<T>(
  path: string,
  schema: z.ZodType<T>,
): Promise<T> {
  return schema.parse(JSON.parse(await readFile(`cache/${path}`, "utf8")))
}
export async function writeCache<T>(
  path: string,
  data: T,
  schema: z.ZodType<T>,
): Promise<void> {
  await mkdir("cache", { recursive: true })
  await writeFile(`cache/${path}`, `${JSON.stringify(schema.parse(data))}\n`)
}
