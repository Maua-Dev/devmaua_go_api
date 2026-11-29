import { expect, test } from "bun:test"
import { generateAlias } from "@/features/short-links/services/generate-alias"

test("discards an automatically generated alias with the reserved api prefix", () => {
  const reserved = [0, 15, 8, 0, 0, 0, 0, 0] // apiaaaaa
  const allowed = [0, 15, 9, 1, 2, 3, 4, 35] // apjbcde9
  const indexes = [...reserved, ...allowed].values()

  expect(
    generateAlias(() => {
      const index = indexes.next()
      if (index.done) throw new Error("Unexpected random index request")
      return index.value
    }),
  ).toBe("apjbcde9")
})
