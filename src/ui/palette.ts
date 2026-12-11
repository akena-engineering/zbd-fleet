// Canvas and SVG colours. Mirrors the :root tokens in styles.css (canvas and
// SVG fills read these); change both together. COLORS is the dark intro
// canvas; the page charts read CSS variables so they work on light and dark.
// One colour per production node, straight from zbdpay.com: electric blue,
// lilac, sky and lime.
import type { Alias } from "../chain/fleet"

/** "#rrggbb" at opacity `a`, as an rgba() string. */
export function alpha(hex: string, a: number): string {
  const n = Number.parseInt(hex.slice(1), 16)
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${a})`
}

export const COLORS = {
  night: "#03051c",
  deck: "#080c2c",
  ink: "#f2f4ff",
  ink2: "#c9cfe3",
  ink3: "#8d97b5",
  ink4: "#4a5072",
  /** A force close: one side closed unilaterally. Always also hatched. */
  force: "#ffb547",
  /** A cooperative close. */
  coop: "#56608a",
  /** The frozen public map. */
  frost: "#dff1ff",
}

/** One colour per production node; the small nodes share a grey. */
export const NODE_COLOR: Record<Alias, string> = {
  zlnd0: "#0822f5",
  zlnd1: "#d1a8ff",
  zlnd5: "#a3d8ff",
  zlnd6: "#b6fb48",
  zlnd3: "#9a9db0",
  zlnd4: "#9a9db0",
  zlnd7: "#9a9db0",
  zlnd8: "#9a9db0",
}

/** The node colour as a CSS variable, so a scope (the blue stage) can lift a
 * colour that would vanish on its background. Not for SVG fill attributes. */
export const nodeVar = (a: Alias): string => `var(--${a})`
