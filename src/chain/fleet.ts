export type Alias =
  | "zlnd0"
  | "zlnd1"
  | "zlnd3"
  | "zlnd4"
  | "zlnd5"
  | "zlnd6"
  | "zlnd7"
  | "zlnd8"
export const FLEET: Record<Alias, { pubkey: string; inRotation: boolean }> = {
  zlnd0: {
    pubkey:
      "0251fff168b58b74e9b476af5a515b91fe0540a3681bc97fbb65379a807aea5f66",
    inRotation: true,
  },
  zlnd1: {
    pubkey:
      "03d6b14390cd178d670aa2d57c93d9519feaae7d1e34264d8bbb7932d47b75a50d",
    inRotation: true,
  },
  zlnd3: {
    pubkey:
      "02c3e01efd4f1944e9a50939f34cb275716fcd438769cbc0126b015677fa3b187e",
    inRotation: false,
  },
  zlnd4: {
    pubkey:
      "03bf2ff8699e5528f65d41656d405c4002dd2415e4491e945fd465890bc3a9ce23",
    inRotation: false,
  },
  zlnd5: {
    pubkey:
      "03d506016e3e0e540ac26d557a412520ea24990ca9405d410c24122f648752b830",
    inRotation: true,
  },
  zlnd6: {
    pubkey:
      "0349cb2f33d5542432b016405a22dfda18617d87abe4718e61c45909b8a5449329",
    inRotation: true,
  },
  zlnd7: {
    pubkey:
      "03ac0cf6da1916725f86d49ab35275b7b362054845e85c33ac181118aac266ebb7",
    inRotation: false,
  },
  zlnd8: {
    pubkey:
      "02c3b0963276dc5f031a9147c3df203d6a03e194aa2934a821fa7709adc926263a",
    inRotation: false,
  },
}
export const FLEET_PUBKEYS: ReadonlySet<string> = new Set(
  Object.values(FLEET).map((node) => node.pubkey),
)
export function aliasOf(pubkey: string): Alias | null {
  return (
    (Object.keys(FLEET) as Alias[]).find(
      (alias) => FLEET[alias].pubkey === pubkey,
    ) ?? null
  )
}
export const SNAPSHOT_DAY = "2026-08-30"
