import { json, Router, type Request, type Response } from "express"
import type { ShortLinkRepository } from "@/features/short-links/interfaces/short-link-repository"
import {
  parseCreateRequest,
  parsePage,
  parseSearchQuery,
  parseUpdateRequest,
} from "@/features/short-links/routes/validation"
import { createShortLink } from "@/features/short-links/usecases/create-short-link"
import { deleteShortLink } from "@/features/short-links/usecases/delete-short-link"
import { getShortLink } from "@/features/short-links/usecases/get-short-link"
import { listShortLinks } from "@/features/short-links/usecases/list-short-links"
import { searchShortLinks } from "@/features/short-links/usecases/search-short-links"
import { updateShortLink } from "@/features/short-links/usecases/update-short-link"
import type { Output } from "@/shared/dtos/output"
import { ApiResponse } from "@/shared/http/api-response"

function sendOutput<T>(output: Output<T>, response: Response): void {
  const { status, body } = ApiResponse.from(output)
  response.status(status).json(body)
}

export function shortLinkRoutes(repository: ShortLinkRepository): Router {
  const router = Router()

  router.get("/", async (request, response) => {
    sendOutput(await listShortLinks({ page: parsePage(request.query.page) }, repository), response)
  })

  router.get("/search", async (request, response) => {
    const query = parseSearchQuery(request.query.q)
    const page = parsePage(request.query.page)
    sendOutput(await searchShortLinks({ query, page }, repository), response)
  })

  router.use(json())

  router.post("/", async (request: Request, response: Response) => {
    const output = await createShortLink(parseCreateRequest(request.body), repository)
    sendOutput(output, response)
  })

  const aliasPath = /^\/([^/]+(?:\/[^/]+)*)\/?$/
  router.patch(aliasPath, async (request, response) => {
    const output = await updateShortLink(
      parseUpdateRequest(request.body),
      repository,
      request.params[0],
    )
    sendOutput(output, response)
  })

  router.delete(aliasPath, async (request, response) => {
    const output = await deleteShortLink(repository, request.params[0])
    if (output.isSuccess) {
      response.status(output.code).end()
    } else {
      sendOutput(output, response)
    }
  })

  return router
}

export function shortLinkRedirect(
  repository: ShortLinkRepository,
  redirectMissingToPanel: boolean,
): Router {
  const router = Router()
  const paths = [/^\/(?!api(?:\/|$))([^/]+)\/?$/i, /^\/(?!api\/)([^/]+(?:\/[^/]+)+)$/i]
  router.get(paths, async (request, response, next) => {
    if (/%2f/i.test(request.path)) {
      next()
      return
    }
    const output = await getShortLink(repository, request.params[0])
    if (!output.isSuccess) {
      if (redirectMissingToPanel && output.code === 404) {
        next()
        return
      }
      sendOutput(output, response)
      return
    }
    response
      .status(302)
      .set("Location", output.value.destinationUrl)
      .set("Cache-Control", "no-store")
      .end()
  })
  return router
}
