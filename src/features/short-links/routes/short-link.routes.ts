import { json, Router, type Request, type Response } from "express"
import type { ShortLinkRepository } from "@/features/short-links/interfaces/short-link-repository"
import { parseCreateRequest, parsePage, parseSearchQuery, parseUpdateRequest } from "@/features/short-links/routes/validation"
import { createShortLink } from "@/features/short-links/usecases/create-short-link"
import { deleteShortLink } from "@/features/short-links/usecases/delete-short-link"
import { getShortLink } from "@/features/short-links/usecases/get-short-link"
import { listShortLinks } from "@/features/short-links/usecases/list-short-links"
import { searchShortLinks } from "@/features/short-links/usecases/search-short-links"
import { updateShortLink } from "@/features/short-links/usecases/update-short-link"
import { authenticate, type AuthLocals } from "@/shared/auth/authenticate"
import type { TokenVerifier } from "@/shared/auth/interfaces/token-verifier"
import { success } from "@/shared/http/api-response"

export type ShortLinkRouteDependencies = {
  repository: ShortLinkRepository
  tokenVerifier: TokenVerifier
  clock: () => Date
  generateAlias: () => string
}

type AuthResponse = Response<unknown, AuthLocals>

export function shortLinkRoutes(dependencies: ShortLinkRouteDependencies): Router {
  const router = Router()
  const { repository, tokenVerifier } = dependencies

  router.use(authenticate(tokenVerifier))
  router.use(json())

  router.post("/", (request: Request, response: AuthResponse) => {
    const link = createShortLink(dependencies, parseCreateRequest(request.body), response.locals.subject)
    response.status(201).json(success(link))
  })

  router.get("/", (request, response) => {
    response.json(success(listShortLinks(repository, { page: parsePage(request.query.page) })))
  })

  router.get("/search", (request, response) => {
    const query = parseSearchQuery(request.query.q)
    const page = parsePage(request.query.page)
    response.json(success(searchShortLinks(repository, { query, page })))
  })

  router.patch("/:alias", (request: Request<{ alias: string }>, response: AuthResponse) => {
    const link = updateShortLink(
      dependencies, request.params.alias, parseUpdateRequest(request.body), response.locals.subject,
    )
    response.json(success(link))
  })

  router.delete("/:alias", (request, response) => {
    deleteShortLink(repository, request.params.alias)
    response.status(204).end()
  })

  return router
}

export function shortLinkRedirect(repository: ShortLinkRepository): Router {
  const router = Router()
  router.get("/:alias", (request, response) => {
    const { destinationUrl } = getShortLink(repository, request.params.alias)
    response.status(302).set("Location", destinationUrl).set("Cache-Control", "no-store").end()
  })
  return router
}
