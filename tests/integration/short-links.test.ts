import { afterEach, beforeEach, expect, setSystemTime, test } from "bun:test"
import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { createApp } from "@/app"
import { InMemoryShortLinkRepository } from "@/features/short-links/repositories/in-memory-short-link.repository"

let server: Server
let baseUrl: string
let now: number

beforeEach(async () => {
  now = Date.parse("2026-01-01T00:00:00Z")
  setSystemTime(now)
  const app = createApp(new InMemoryShortLinkRepository(), {
    async verify(token) {
      if (token !== "author" && token !== "editor") throw new Error("Invalid token")
      return { sub: token }
    },
  })
  server = createServer(app)
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject)
    server.listen(0, "127.0.0.1", resolve)
  })
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

afterEach(async () => {
  setSystemTime()
  if (server?.listening) {
    await new Promise<void>((resolve, reject) =>
      server.close(error => (error ? reject(error) : resolve())),
    )
  }
})

function request(path: string, method = "GET", token?: string, body?: unknown) {
  const headers = new Headers()
  if (token !== undefined) headers.set("Authorization", `Bearer ${token}`)
  if (body !== undefined) headers.set("Content-Type", "application/json")
  return fetch(baseUrl + path, {
    method,
    headers,
    body: JSON.stringify(body),
    redirect: "manual",
  })
}

const destinationUrl = "https://example.org/form?step=1"

function create(alias?: string, destination = destinationUrl) {
  return request("/api/links", "POST", "author", { alias, destinationUrl: destination })
}

test("redirects publicly without a body or cache and follows destination edits", async () => {
  const missing = await request("/form")
  expect(missing.status).toBe(404)
  expect(await missing.json()).toEqual({
    errorMessages: ["Link curto não encontrado"],
    messages: [],
    isSuccess: false,
    result: null,
  })

  expect((await create("form")).status).toBe(201)
  const redirect = await request("/form")
  expect(redirect.status).toBe(302)
  expect(redirect.headers.get("location")).toBe(destinationUrl)
  expect(redirect.headers.get("cache-control")).toBe("no-store")
  expect(await redirect.text()).toBe("")
  expect((await request("/form/")).headers.get("location")).toBe(destinationUrl)

  expect(
    (
      await request("/api/links/form", "PATCH", "editor", {
        destinationUrl: "http://example.org/new",
      })
    ).status,
  ).toBe(200)
  expect((await request("/form")).headers.get("location")).toBe("http://example.org/new")
})

test("requires a valid access token to create, update, or delete short links", async () => {
  const routes = [
    ["POST", "/api/links"],
    ["PATCH", "/api/links/form"],
    ["DELETE", "/api/links/form"],
    ["PATCH", "/api/links/form%2F2027"],
    ["DELETE", "/api/links/form%2F2027"],
  ]
  for (const [method, path] of routes) {
    for (const token of [undefined, "invalid"]) {
      const response = await request(path, method, token)
      expect(response.status).toBe(401)
      expect(await response.json()).toMatchObject({ isSuccess: false, messages: [], result: null })
    }
  }
})

test("uses the authenticated subject and server clock for audit metadata", async () => {
  const endpoint = "/api/links"
  const initial = await request(endpoint, "POST", "author", {
    alias: "form",
    destinationUrl,
    description: " Formulário ",
    createdAt: "ignored",
    createdBy: "ignored",
    updatedAt: "ignored",
    updatedBy: "ignored",
  })
  expect(initial.status).toBe(201)
  const createdAt = new Date(now).toISOString()
  expect(await initial.json()).toEqual({
    errorMessages: [],
    messages: [],
    isSuccess: true,
    result: {
      alias: "form",
      destinationUrl,
      description: "Formulário",
      createdAt,
      createdBy: "author",
      updatedAt: createdAt,
      updatedBy: "author",
    },
  })

  now += 1000
  setSystemTime(now)
  const edited = await request(`${endpoint}/form`, "PATCH", "editor", {
    description: null,
    createdBy: "ignored",
    updatedBy: "ignored",
  })
  expect(edited.status).toBe(200)
  const updated = await edited.json()
  expect(updated.result).toEqual({
    alias: "form",
    destinationUrl,
    description: null,
    createdAt,
    createdBy: "author",
    updatedAt: new Date(now).toISOString(),
    updatedBy: "editor",
  })

  now += 1000
  setSystemTime(now)
  const repeated = await request(`${endpoint}/form`, "PATCH", "author", { description: null })
  expect(await repeated.json()).toEqual(updated)
  expect(
    (await request(`${endpoint}/form`, "PATCH", "author", { updatedAt: "ignored" })).status,
  ).toBe(400)
})

test("permits only one concurrent creation of a manual alias", async () => {
  const results = await Promise.all([create("shared"), create("shared")])
  expect(results.map(response => response.status).sort()).toEqual([201, 409])
  const { result } = await (await request("/api/links", "GET", "editor")).json()
  expect(result.items.map((link: { alias: string }) => link.alias)).toEqual(["shared"])
})

test("rejects conflicting renames atomically and releases renamed and deleted aliases", async () => {
  const secondDestination = "https://example.org/second"
  await create("first")
  await create("second", secondDestination)

  const endpoint = "/api/links/"
  const conflict = await request(`${endpoint}first`, "PATCH", "editor", {
    alias: "second",
    destinationUrl: "https://example.org/changed",
  })
  expect(conflict.status).toBe(409)
  expect((await request("/first")).headers.get("location")).toBe(destinationUrl)
  expect((await request("/second")).headers.get("location")).toBe(secondDestination)

  const renamed = await request(`${endpoint}first`, "PATCH", "editor", { alias: "third" })
  expect(renamed.status).toBe(200)
  expect((await renamed.json()).result.alias).toBe("third")
  expect((await request("/first")).status).toBe(404)
  expect((await request("/third")).headers.get("location")).toBe(destinationUrl)
  expect((await create("first")).status).toBe(201)

  const deleted = await request(`${endpoint}third`, "DELETE", "editor")
  expect(deleted.status).toBe(204)
  expect(await deleted.text()).toBe("")
  expect((await request("/third")).status).toBe(404)
  expect((await request(`${endpoint}third`, "DELETE", "editor")).status).toBe(404)
  expect((await request(`${endpoint}third`, "PATCH", "editor", { description: "x" })).status).toBe(
    404,
  )
  expect((await create("third")).status).toBe(201)
})

test("generates an eight-character alias and defaults the description to null", async () => {
  const response = await create()
  expect(response.status).toBe(201)
  expect((await response.json()).result).toMatchObject({
    alias: expect.stringMatching(/^[a-z0-9]{8}$/),
    description: null,
    destinationUrl,
  })
})

test("manages complete aliases independently of their prefixes", async () => {
  const alias = "form/2027"
  const nested = "form/2027/api"
  const nestedDestination = "https://example.org/nested"
  const editedDestination = "https://example.org/edited"
  const endpoint = (alias: string) => `/api/links/${encodeURIComponent(alias)}`
  expect((await create("form")).status).toBe(201)
  expect((await create(alias, nestedDestination)).status).toBe(201)
  expect((await request("/form")).headers.get("location")).toBe(destinationUrl)
  expect((await request(`/${alias}?source=test`)).headers.get("location")).toBe(nestedDestination)
  for (const path of ["/form%2F2027", "/form%2f2027", "/form/2027/"]) {
    expect((await request(path)).status).toBe(404)
  }

  const search = await request("/api/links/search?q=form%2F2027")
  expect(search.status).toBe(200)
  expect((await search.json()).result.items).toEqual([expect.objectContaining({ alias })])

  const conflict = await request(endpoint("form"), "PATCH", "editor", {
    alias,
    destinationUrl: editedDestination,
  })
  expect(conflict.status).toBe(409)
  expect((await request("/form")).headers.get("location")).toBe(destinationUrl)
  expect((await request(`/${alias}`)).headers.get("location")).toBe(nestedDestination)

  const edited = await request(endpoint(alias), "PATCH", "editor", {
    destinationUrl: editedDestination,
    description: "Novo destino",
  })
  expect(edited.status).toBe(200)
  expect((await edited.json()).result).toMatchObject({
    alias,
    destinationUrl: editedDestination,
    description: "Novo destino",
  })
  expect((await request(`/${alias}`)).headers.get("location")).toBe(editedDestination)

  expect((await request(endpoint("form"), "PATCH", "editor", { alias: nested })).status).toBe(200)
  expect((await request("/form")).status).toBe(404)
  expect((await request(`/${nested}`)).headers.get("location")).toBe(destinationUrl)
  expect((await request(endpoint(nested), "PATCH", "editor", { alias: "form" })).status).toBe(200)
  expect((await create(nested, nestedDestination)).status).toBe(201)

  expect((await request(endpoint(alias), "DELETE", "editor")).status).toBe(204)
  expect((await request(`/${alias}`)).status).toBe(404)
  expect((await request("/form")).headers.get("location")).toBe(destinationUrl)
  expect((await request(`/${nested}`)).headers.get("location")).toBe(nestedDestination)
  expect((await create(alias)).status).toBe(201)
})

test("validates the same manual alias rules on creation and editing", async () => {
  expect((await create("initial")).status).toBe(201)
  const two = "a/b"
  const three = "a/b-c/api"
  const max = `a/${"b".repeat(62)}`
  for (const alias of [two, three, max, "ps/2027-1", "psel/2027-1"]) {
    expect((await create(alias)).status).toBe(201)
  }
  let current = "initial"
  for (const alias of ["a/c", "a/c-d/api", `a/${"c".repeat(62)}`]) {
    const response = await request(`/api/links/${encodeURIComponent(current)}`, "PATCH", "editor", {
      alias,
    })
    expect(response.status).toBe(200)
    expect((await response.json()).result.alias).toBe(alias)
    current = alias
  }
  for (const alias of [
    "ab",
    `${max}b`,
    "/abc",
    "abc/",
    "a//b",
    "a/../b",
    "a/./b",
    "a/B",
    "a/b--c",
    "a/b%2Fc",
    "api",
    "api/abc",
    "apis",
  ]) {
    for (const response of [
      await create(alias),
      await request(`/api/links/${encodeURIComponent(current)}`, "PATCH", "editor", { alias }),
    ]) {
      expect(response.status).toBe(400)
      expect((await response.json()).errorMessages).toEqual([
        expect.stringMatching(
          alias.startsWith("api") ? /prefixo api é reservado/ : /Alias inválido/,
        ),
      ])
    }
  }
})

test("lists and searches publicly with sorting and pagination", async () => {
  const endpoint = "/api/links"
  for (let index = 0; index < 101; index++) {
    expect((await create(`form-${String(index).padStart(3, "0")}`)).status).toBe(201)
  }
  expect((await create("unrelated")).status).toBe(201)

  now += 1000
  setSystemTime(now)
  await request(`${endpoint}/form-100`, "PATCH", "editor", { description: "recent" })
  const firstPage = await request(endpoint)
  expect(firstPage.status).toBe(200)
  const { result: first } = await firstPage.json()
  expect(first.page).toBe(1)
  expect(first.hasNextPage).toBe(true)
  expect(first.items).toHaveLength(100)
  expect(first.items[0].alias).toBe("form-100")
  expect(first.items[1].alias).toBe("form-000")
  expect(first.items[99].alias).toBe("form-098")

  const second = await request(`${endpoint}/search?q=%20ORM-%20&page=2`)
  expect(second.status).toBe(200)
  expect((await second.json()).result).toEqual({
    page: 2,
    hasNextPage: false,
    items: [expect.objectContaining({ alias: "form-099" })],
  })
  const empty = await request(`${endpoint}?page=3`)
  expect((await empty.json()).result).toEqual({ items: [], page: 3, hasNextPage: false })

  const exact = await request(`${endpoint}/search?q=form-055`)
  expect((await exact.json()).result.items).toEqual([
    expect.objectContaining({ alias: "form-055" }),
  ])
  for (const query of ["?page=0", "?page=1.5", "?page=1&page=2", "/search", "/search?q=%20"]) {
    expect((await request(endpoint + query)).status).toBe(400)
  }
})

test("rejects invalid input with the JSON error envelope", async () => {
  const response = await create("INVALID", "https://go.devmaua.com/form")
  expect(response.status).toBe(400)
  expect(await response.json()).toEqual({
    errorMessages: ["Informe uma URL de destino externa com HTTP ou HTTPS"],
    messages: [],
    isSuccess: false,
    result: null,
  })
})

test("uses the same serialized destination in JSON and the redirect header", async () => {
  const created = await create("cafe", "https://münich.example/café")
  expect(created.status).toBe(201)
  const { result } = await created.json()
  expect(result.destinationUrl).toBe("https://xn--mnich-kva.example/caf%C3%A9")
  expect((await request("/cafe")).headers.get("location")).toBe(result.destinationUrl)
})
