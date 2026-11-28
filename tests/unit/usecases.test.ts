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
  const unexpected = () => {
    throw new Error("Unexpected repository operation")
  }
  return {
    find: unexpected,
    list: unexpected,
    insert: unexpected,
    replace: unexpected,
    remove: unexpected,
    ...overrides,
  }
}

test("retries generated aliases on collision", () => {
  const insert = mock(() => true)
  const find = mock((_alias: string): ShortLink | undefined => undefined).mockImplementationOnce(
    alias => ({ ...original, alias }),
  )
  const repository = mockRepository({ find, insert })
  const result = createShortLink({ destinationUrl: original.destinationUrl }, repository, "author")

  expect(result).toMatchObject({ isSuccess: true, code: 201 })
  if (!result.isSuccess) throw new Error(result.message)
  expect(find).toHaveBeenCalledTimes(2)
  expect(find.mock.calls[1]).toEqual([result.value.alias])
  expect(insert).toHaveBeenCalledTimes(1)
  expect(insert).toHaveBeenCalledWith(result.value)
})

test("rejects an occupied manual alias before inserting", () => {
  const repository = mockRepository({ find: () => original })

  expect(
    createShortLink(
      { alias: original.alias, destinationUrl: original.destinationUrl },
      repository,
      "author",
    ),
  ).toMatchObject({ isSuccess: false, code: 409, message: "Este alias já está em uso." })
})

test("stops after three occupied generated aliases", () => {
  const find = mock((alias: string) => ({ ...original, alias }))
  const repository = mockRepository({ find })

  expect(
    createShortLink({ destinationUrl: original.destinationUrl }, repository, "author"),
  ).toMatchObject({
    isSuccess: false,
    code: 503,
    message: "Não foi possível gerar um alias disponível. Tente novamente.",
  })
  expect(find).toHaveBeenCalledTimes(3)
})

test("preserves audit fields on a no-op update", () => {
  const repository = mockRepository({ find: () => original })
  const result = updateShortLink(
    { destinationUrl: original.destinationUrl },
    repository,
    original.alias,
    "editor",
  )

  expect(result.value).toEqual(original)
})

test("uses creation time and alias to break ties in update time", () => {
  const links = [
    { ...original, alias: "aaa", updatedAt: secondTime },
    { ...original, alias: "ccc", createdAt: secondTime, updatedAt: secondTime },
    { ...original, alias: "bbb", createdAt: secondTime, updatedAt: secondTime },
  ]
  const repository = mockRepository({ list: () => links })
  expect(listShortLinks({ page: 1 }, repository).value?.items.map(link => link.alias)).toEqual([
    "bbb",
    "ccc",
    "aaa",
  ])
})

test("paginates at the 100-item boundary and returns an empty page past the end", () => {
  const links = Array.from({ length: 101 }, (_, index) => ({
    ...original,
    alias: `form-${String(index).padStart(3, "0")}`,
  }))
  const repository = mockRepository({ list: () => links })

  expect(listShortLinks({ page: 1 }, repository).value).toEqual({
    page: 1,
    items: links.slice(0, 100),
    hasNextPage: true,
  })
  expect(listShortLinks({ page: 2 }, repository).value).toEqual({
    page: 2,
    items: [links[100]],
    hasNextPage: false,
  })
  expect(listShortLinks({ page: 3 }, repository).value).toEqual({
    page: 3,
    items: [],
    hasNextPage: false,
  })
})
