import express, { type ErrorRequestHandler, type Express } from "express"
import type { ShortLinkRepository } from "@/features/short-links/interfaces/short-link-repository"
import type { TokenVerifier } from "@/shared/auth/interfaces/token-verifier"
import { shortLinkRedirect, shortLinkRoutes } from "@/features/short-links/routes/short-link.routes"
import { failure } from "@/shared/http/api-response"
import { HttpError } from "@/shared/http/http-error"

const handleError: ErrorRequestHandler = (error: unknown, _request, response, next) => {
  if (response.headersSent) {
    next(error)
    return
  }
  if (error instanceof HttpError) {
    response.status(error.status).json(failure(error.message))
    return
  }

  const status = error && typeof error === "object" && "status" in error ? error.status : undefined
  switch (status) {
    case 400:
      response.status(400).json(failure("Requisição inválida."))
      break
    case 413:
      response.status(413).json(failure("O corpo da requisição excede o tamanho permitido."))
      break
    case 415:
      response.status(415).json(failure("Formato do corpo da requisição não suportado."))
      break
    default:
      response.status(500).json(failure("Erro interno do servidor."))
  }
}

export function createApp(
  repository: ShortLinkRepository,
  tokenVerifier: TokenVerifier,
  generateAlias: () => string,
): Express {
  const app = express()
  app.use("/api/links", shortLinkRoutes(repository, tokenVerifier, generateAlias))
  app.use(shortLinkRedirect(repository))
  app.use((_request, response) => {
    response.status(404).json(failure("Rota não encontrada."))
  })
  app.use(handleError)
  return app
}
