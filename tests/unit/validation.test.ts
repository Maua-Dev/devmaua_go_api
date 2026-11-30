import { expect, test } from "bun:test"
import { parseCreateRequest } from "@/features/short-links/routes/validation"

test("accepts an external destination with an chosen alias and trimmed description", () => {
  expect(
    parseCreateRequest({
      destinationUrl: "http://example.org/form",
      alias: "form",
      description: " formulário ",
      createdBy: "ignored",
    }),
  ).toEqual({
    destinationUrl: "http://example.org/form",
    alias: "form",
    description: "formulário",
  })
})

const destinationUrl = "https://example.org/form"

test("validates alias syntax and bounds", () => {
  for (const alias of ["ab", "a".repeat(65), "Abc", "ab--c", "-abc", "abc-", "a_c", null]) {
    expect(() => parseCreateRequest({ alias, destinationUrl })).toThrow("Alias inválido")
  }
  for (const alias of ["a-1", "a".repeat(64)]) {
    expect(parseCreateRequest({ alias, destinationUrl }).alias).toBe(alias)
  }
})

test("validates absolute HTTP destinations and rejects the shortlink host", () => {
  for (const destinationUrl of [
    "/form",
    "example.org/form",
    "https:example.org/form",
    "ftp://example.org/form",
    "https:///example.org",
    "https://GO.DEVMAUA.COM:443/form",
    "https://go.devmaua.com./form",
    "https://go.dev.devmaua.com/form",
  ]) {
    expect(() => parseCreateRequest({ destinationUrl })).toThrow("URL de destino externa")
  }
})

test("validates description length after trimming", () => {
  const description = "a".repeat(500)
  expect(
    parseCreateRequest({ alias: "form", destinationUrl, description: ` ${description} ` })
      .description,
  ).toBe(description)
  for (const description of ["   ", "a".repeat(501), null, 123]) {
    expect(() => parseCreateRequest({ alias: "form", destinationUrl, description })).toThrow(
      "1 a 500 caracteres",
    )
  }
})
