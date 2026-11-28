const assert = require("node:assert/strict")
const { test } = require("node:test")

test("parses the API Gateway JSON body after token verification", async () => {
  process.env.STAGE = "LOCAL"
  const { handler } = require("../../dist/lambda.cjs")
  const response = await handler(
    {
      version: "2.0",
      rawPath: "/api/links",
      rawQueryString: "",
      headers: { authorization: "Bearer dev-token", "content-type": "application/json" },
      requestContext: { http: { method: "POST", sourceIp: "127.0.0.1" } },
      body: JSON.stringify({ alias: "sample", destinationUrl: "https://example.org" }),
      isBase64Encoded: false,
    },
    {},
  )

  assert.equal(response.statusCode, 201, response.body)
  assert.equal(JSON.parse(response.body).result.alias, "sample")
})
