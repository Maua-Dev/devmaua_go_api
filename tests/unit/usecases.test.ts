import { expect, test } from "bun:test"
import { InMemoryShortLinkRepository } from "@/features/short-links/repositories/in-memory-short-link.repository"
import { createShortLink } from "@/features/short-links/usecases/create-short-link"
import { listShortLinks } from "@/features/short-links/usecases/list-short-links"
import { updateShortLink } from "@/features/short-links/usecases/update-short-link"

test("retries generated collisions and preserves audit fields on a no-op update", () => {
  const repository = new InMemoryShortLinkRepository()
  const clock = () => new Date("2026-01-01T00:00:00Z")
  const generateAlias = () => "first123"
  const input = { destinationUrl: "https://example.org/form" }
  const first = createShortLink({ repository, clock, generateAlias }, input, "author")
  const candidates = ["first123", "second12"][Symbol.iterator]()
  const second = createShortLink({
    repository, clock, generateAlias: () => candidates.next().value!,
  }, input, "author")

  expect(second.alias).toBe("second12")
  expect(updateShortLink({ repository, clock: () => new Date() }, first.alias, input, "editor")).toEqual(first)
})

test("uses creation time and alias to break ties in update time", () => {
  const repository = new InMemoryShortLinkRepository()
  let now = Date.parse("2026-01-01T00:00:00Z")
  const clock = () => new Date(now)
  const generateAlias = () => "unused"
  const destinationUrl = "https://example.org/form"
  createShortLink({ repository, clock, generateAlias }, { alias: "aaa", destinationUrl }, "author")
  now += 1000
  createShortLink({ repository, clock, generateAlias }, { alias: "ccc", destinationUrl }, "author")
  createShortLink({ repository, clock, generateAlias }, { alias: "bbb", destinationUrl }, "author")
  updateShortLink({ repository, clock }, "aaa", { description: "updated" }, "editor")

  const result = listShortLinks(repository, { page: 1 })
  expect(result.items.map(link => link.alias)).toEqual(["bbb", "ccc", "aaa"])
})
