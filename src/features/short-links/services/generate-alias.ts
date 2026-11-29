import { randomInt } from "node:crypto"

const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789"

export function generateAlias(pickIndex: (max: number) => number = randomInt): string {
  let alias: string
  do {
    alias = Array.from({ length: 8 }, () => alphabet[pickIndex(alphabet.length)]).join("")
  } while (alias.startsWith("api"))
  return alias
}
