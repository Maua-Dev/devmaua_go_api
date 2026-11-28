import { expect, test } from "bun:test"
import { Output } from "@/shared/dtos/output"
import { ApiResponse } from "@/shared/http/api-response"

test("puts a success message in messages and preserves the payload", () => {
  const link = { alias: "form" }

  expect(ApiResponse.from(Output.succeeded(link, 201, "Link criado."))).toEqual({
    status: 201,
    body: { isSuccess: true, result: link, messages: ["Link criado."], errorMessages: [] },
  })
})

test("puts a failure message in errorMessages and keeps the cause internal", () => {
  const error = new Error("Internal cause")

  expect(ApiResponse.from(Output.failed(409, "Este alias já está em uso.", error))).toEqual({
    status: 409,
    body: {
      isSuccess: false,
      result: null,
      messages: [],
      errorMessages: ["Este alias já está em uso."],
    },
  })
})
