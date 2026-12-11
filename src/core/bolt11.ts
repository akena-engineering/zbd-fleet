import { secp256k1 } from "@noble/curves/secp256k1"
import { sha256 } from "@noble/hashes/sha256"

const alphabet = "qpzry9x8gf2tvdw0s3jn54khce6mua7l"
function bytes(words: number[], pad: boolean): Uint8Array {
  let acc = 0,
    bits = 0
  const out: number[] = []
  for (const word of words) {
    acc = (acc << 5) | word
    bits += 5
    while (bits >= 8) {
      bits -= 8
      out.push((acc >>> bits) & 255)
    }
  }
  if (pad && bits) out.push((acc << (8 - bits)) & 255)
  return Uint8Array.from(out)
}
export function payee(pr: string): { pubkey: string; ts: number } {
  if (pr !== pr.toLowerCase() && pr !== pr.toUpperCase())
    throw new Error("Mixed case invoice")
  const s = pr.toLowerCase(),
    pos = s.lastIndexOf("1"),
    hrp = s.slice(0, pos)
  if (!hrp.startsWith("lnbc") || pos < 1)
    throw new Error("Invalid invoice prefix")
  const words = [...s.slice(pos + 1)].map((c) => alphabet.indexOf(c))
  if (words.length < 117 || words.some((w) => w < 0))
    throw new Error("Invalid invoice")
  let check = 1
  const generators = [
    0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3,
  ]
  for (const value of [...hrp]
    .map((c) => c.charCodeAt(0) >>> 5)
    .concat(
      [0],
      [...hrp].map((c) => c.charCodeAt(0) & 31),
      words,
    )) {
    const top = check >>> 25
    check = ((check & 0x1ffffff) << 5) ^ value
    for (let i = 0; i < 5; i++) if ((top >>> i) & 1) check ^= generators[i] ?? 0
  }
  if (check !== 1) throw new Error("Invalid invoice checksum")
  const payload = words.slice(0, -6),
    data = payload.slice(0, -104),
    sig = bytes(payload.slice(-104), false)
  const hash = sha256(
    new Uint8Array([...new TextEncoder().encode(hrp), ...bytes(data, true)]),
  )
  return {
    pubkey: secp256k1.Signature.fromCompact(sig.slice(0, 64))
      .addRecoveryBit(sig[64] ?? 0)
      .recoverPublicKey(hash)
      .toHex(true),
    ts: data.slice(0, 7).reduce((a, v) => a * 32 + v, 0),
  }
}
