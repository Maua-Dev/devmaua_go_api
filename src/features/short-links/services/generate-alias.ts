import { randomInt } from "node:crypto"

const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789"

export function generateAlias(): string {
  return Array.from({ length: 8 }, () => alphabet[randomInt(alphabet.length)]).join("")
}
