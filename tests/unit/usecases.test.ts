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

test("retries generated aliases on collision", async () => {
  const insert = mock(async (_link: ShortLink) => true).mockResolvedValueOnce(false)
  const repository = mockRepository({ insert })
  const result = await createShortLink(
    { destinationUrl: original.destinationUrl },
    repository,
    "author",
  )

  expect(result).toMatchObject({ isSuccess: true, code: 201 })
  if (!result.isSuccess) throw new Error(result.message)
  expect(insert).toHaveBeenCalledTimes(2)
  expect(insert.mock.calls[1]).toEqual([result.value])
})

test("rejects an occupied manual alias", async () => {
  const insert = mock(async () => false)
  const repository = mockRepository({ insert })

  expect(
    await createShortLink(
      { alias: original.alias, destinationUrl: original.destinationUrl },
      repository,
      "author",
    ),
  ).toMatchObject({ isSuccess: false, code: 409, message: "Este alias já está em uso" })
  expect(insert).toHaveBeenCalledTimes(1)
})

test("stops after three occupied generated aliases", async () => {
  const insert = mock(async () => false)
  const repository = mockRepository({ insert })

  expect(
    await createShortLink({ destinationUrl: original.destinationUrl }, repository, "author"),
  ).toMatchObject({
    isSuccess: false,
    code: 503,
    message: "Não foi possível gerar um alias disponível. Tente novamente",
  })
  expect(insert).toHaveBeenCalledTimes(3)
})

test("preserves audit fields on a no-op update", async () => {
  const repository = mockRepository({ find: async () => original })
  const result = await updateShortLink(
    { destinationUrl: original.destinationUrl },
    repository,
    original.alias,
    "editor",
  )

  expect(result.value).toEqual(original)
})

test("reports a concurrent edit as a conflict", async () => {
  const replace = mock(async () => "changed" as const)
  const repository = mockRepository({ find: async () => original, replace })

  expect(
    await updateShortLink({ description: "new" }, repository, original.alias, "editor"),
  ).toMatchObject({
    isSuccess: false,
    code: 409,
    message: "O link curto foi alterado. Tente novamente",
  })
  expect(replace).toHaveBeenCalledWith(expect.objectContaining({ description: "new" }), original)
})

test("uses creation time and alias to break ties in update time", async () => {
  const links = [
    { ...original, alias: "aaa", updatedAt: secondTime },
    { ...original, alias: "ccc", createdAt: secondTime, updatedAt: secondTime },
    { ...original, alias: "bbb", createdAt: secondTime, updatedAt: secondTime },
  ]
  const repository = mockRepository({ list: async () => links })
  expect(
    (await listShortLinks({ page: 1 }, repository)).value?.items.map(link => link.alias),
  ).toEqual(["bbb", "ccc", "aaa"])
})

test("paginates at the 100-item boundary and returns an empty page past the end", async () => {
  const links = Array.from({ length: 101 }, (_, index) => ({
    ...original,
    alias: `form-${String(index).padStart(3, "0")}`,
  }))
  const repository = mockRepository({ list: async () => links })

  expect((await listShortLinks({ page: 1 }, repository)).value).toEqual({
    page: 1,
    items: links.slice(0, 100),
    hasNextPage: true,
  })
  expect((await listShortLinks({ page: 2 }, repository)).value).toEqual({
    page: 2,
    items: [links[100]],
    hasNextPage: false,
  })
  expect((await listShortLinks({ page: 3 }, repository)).value).toEqual({
    page: 3,
    items: [],
    hasNextPage: false,
  })
})
