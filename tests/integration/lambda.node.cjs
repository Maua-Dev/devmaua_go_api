const assert = require("node:assert/strict")
const { test } = require("node:test")

const panelOrigin = "https://shortlinks.dev.devmaua.com"

// O bundle usa o mesmo estágio local dos demais testes do adaptador Lambda.
process.env.STAGE = "LOCAL"
process.env.PANEL_ORIGIN = panelOrigin

function request(
  method,
  rawPath,
  body,
  headers = { "content-type": "application/json" },
  rawQueryString = "",
) {
  const { handler } = require("../../dist/lambda.cjs")
  return handler(
    {
      version: "2.0",
      rawPath,
      rawQueryString,
      headers,
      requestContext: { http: { method, sourceIp: "127.0.0.1" } },
      body: body === undefined ? "" : JSON.stringify(body),
      isBase64Encoded: false,
    },
    {},
  )
}

test("parses the API Gateway JSON body without authentication", async () => {
  const response = await request("POST", "/api/links", {
    alias: "sample",
    destinationUrl: "https://example.org",
  })

  assert.equal(response.statusCode, 201, response.body)
  assert.equal(JSON.parse(response.body).result.alias, "sample")
})

test("uses the API Gateway v2 raw path for public and administrative routes", async () => {
  const alias = "sample/2027/form"
  const publicPath = `/${alias}`
  const encodedPath = `/${encodeURIComponent(alias)}`
  const adminPath = `/api/links${encodedPath}`
  const created = await request("POST", "/api/links", {
    alias,
    destinationUrl: "https://example.org",
  })
  assert.equal(created.statusCode, 201, created.body)

  const destinationUrl = "https://example.org/edited"
  const edited = await request("PATCH", `/api/links${publicPath}`, { destinationUrl })
  assert.equal(edited.statusCode, 200, edited.body)
  assert.equal(JSON.parse(edited.body).result.alias, alias)

  const redirect = await request("GET", publicPath)
  assert.equal(redirect.statusCode, 302)
  assert.equal(redirect.headers.location, destinationUrl)
  const encoded = await request("GET", encodedPath)
  assert.equal(encoded.statusCode, 302)
  assert.equal(encoded.headers.location, panelOrigin)

  const deleted = await request("DELETE", adminPath)
  assert.equal(deleted.statusCode, 204, deleted.body)
  const removed = await request("GET", publicPath)
  assert.equal(removed.statusCode, 302)
  assert.equal(removed.headers.location, panelOrigin)
})

test("preserves public redirects and panel CORS through API Gateway", async () => {
  const preflight = await request("OPTIONS", "/api/links", undefined, { origin: panelOrigin })
  assert.equal(preflight.statusCode, 204)
  assert.equal(preflight.headers["access-control-allow-origin"], panelOrigin)
  assert.match(preflight.headers["access-control-allow-headers"], /Authorization/)
  const foreignOrigin = await request("OPTIONS", "/api/links", undefined, {
    origin: "https://example.org",
  })
  assert.equal(foreignOrigin.headers["access-control-allow-origin"], undefined)
  assert.equal((await request("POST", "/api/links", undefined, {})).statusCode, 400)

  const missing = await request("GET", "/portal")
  assert.equal(missing.statusCode, 302)
  assert.equal(missing.headers.location, panelOrigin)

  const destinationUrl = "https://example.org"
  const created = await request("POST", "/api/links", { alias: "portal", destinationUrl })
  assert.equal(created.statusCode, 201, created.body)
  const redirect = await request("GET", "/portal", undefined, { origin: panelOrigin })
  assert.equal(redirect.statusCode, 302)
  assert.equal(redirect.headers.location, destinationUrl)
  assert.equal(redirect.headers["cache-control"], "no-store")
  assert.equal(redirect.headers["access-control-allow-origin"], undefined)
})

test("redirects the root and missing public paths to the panel", async () => {
  for (const method of ["GET", "HEAD"]) {
    for (const path of ["/", "/missing", "/missing/nested", "/missing//nested"]) {
      const redirect = await request(method, path, undefined, {}, "utm_source=test")
      assert.equal(redirect.statusCode, 302)
      assert.equal(redirect.headers.location, panelOrigin)
      assert.equal(redirect.headers["cache-control"], "no-store")
      assert.equal(redirect.body, "")
    }
  }
  for (const path of ["/api", "/api/missing", "/API/missing", "/api/links/missing"]) {
    const missing = await request("GET", path)
    assert.equal(missing.statusCode, 404)
    assert.deepEqual(JSON.parse(missing.body).errorMessages, ["Rota não encontrada"])
  }
  for (const path of ["/", "/missing"]) {
    assert.equal((await request("POST", path)).statusCode, 404)
  }
})
