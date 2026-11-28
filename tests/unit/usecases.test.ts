import { expect, mock, test } from "bun:test"
import type { ShortLinkRepository } from "@/features/short-links/interfaces/short-link-repository"
import type { ShortLink } from "@/features/short-links/models/short-link"
import { createShortLink } from "@/features/short-links/usecases/create-short-link"
import { listShortLinks } from "@/features/short-links/usecases/list-short-links"
import { updateShortLink } from "@/features/short-links/usecases/update-short-link"

const firstTime = "2026-01-01T00:00:00.000Z"
const secondTime = "2026-01-01T00:00:01.000Z"
const original: ShortLink = {
  alias: "first123",
  destinationUrl: "https://example.org/form",
  description: null,
  createdAt: firstTime,
  updatedAt: firstTime,
  createdBy: "author",
  updatedBy: "author",
}

function mockRepository(overrides: Partial<ShortLinkRepository>): ShortLinkRepository {
  const unexpected = () => { throw new Error("Unexpected repository operation") }
  return {
    find: unexpected, list: unexpected, insert: unexpected,
    replace: unexpected, remove: unexpected, ...overrides,
  }
}

test("retries generated aliases on collision", () => {
  const repository = mockRepository({ insert: link => link.alias !== original.alias })
  const generateAlias = mock(() => "second12").mockReturnValueOnce("first123")
  const result = createShortLink(
    { repository, clock: () => new Date(firstTime), generateAlias },
    { destinationUrl: original.destinationUrl },
    "author",
  )

  expect(result).toEqual({ ...original, alias: "second12" })
})

test("preserves audit fields on a no-op update", () => {
  const repository = mockRepository({ find: () => original })
  const result = updateShortLink(
    { repository, clock: () => new Date(secondTime) },
    original.alias, { destinationUrl: original.destinationUrl }, "editor",
  )

  expect(result).toEqual(original)
})

test("uses creation time and alias to break ties in update time", () => {
  const links = [
    { ...original, alias: "aaa", updatedAt: secondTime },
    { ...original, alias: "ccc", createdAt: secondTime, updatedAt: secondTime },
    { ...original, alias: "bbb", createdAt: secondTime, updatedAt: secondTime },
  ]
  const repository = mockRepository({ list: () => links })
  expect(listShortLinks(repository, { page: 1 }).items.map(link => link.alias)).toEqual(["bbb", "ccc", "aaa"])
})

test("paginates at the 100-item boundary and returns an empty page past the end", () => {
  const links = Array.from({ length: 101 }, (_, index) => ({
    ...original, alias: `form-${String(index).padStart(3, "0")}`,
  }))
  const repository = mockRepository({ list: () => links })

  expect(listShortLinks(repository, { page: 1 })).toEqual({
    page: 1, items: links.slice(0, 100), hasNextPage: true,
  })
  expect(listShortLinks(repository, { page: 2 })).toEqual({
    page: 2, items: [links[100]], hasNextPage: false,
  })
  expect(listShortLinks(repository, { page: 3 })).toEqual({ page: 3, items: [], hasNextPage: false })
})
