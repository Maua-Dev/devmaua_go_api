import { DynamoDBClient } from "@aws-sdk/client-dynamodb"
import { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb"
import express, { type ErrorRequestHandler, type Express } from "express"
import type { ShortLinkRepository } from "@/features/short-links/interfaces/short-link-repository"
import { DynamoDbShortLinkRepository } from "@/features/short-links/repositories/dynamodb-short-link.repository"
import { InMemoryShortLinkRepository } from "@/features/short-links/repositories/in-memory-short-link.repository"
import type { TokenVerifier } from "@/shared/auth/interfaces/token-verifier"
import { shortLinkRedirect, shortLinkRoutes } from "@/features/short-links/routes/short-link.routes"
import { localTokenVerifier } from "@/shared/auth/services/local-token-verifier"
import { CognitoTokenVerifier } from "@/shared/auth/services/cognito-token-verifier"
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
      response.status(400).json(failure("Requisição inválida"))
      break
    case 413:
      response.status(413).json(failure("O corpo da requisição excede o tamanho permitido"))
      break
    case 415:
      response.status(415).json(failure("Formato do corpo da requisição não suportado"))
      break
    default:
      response.status(500).json(failure("Erro interno do servidor"))
  }
}

export function createApp(repository: ShortLinkRepository, tokenVerifier: TokenVerifier): Express {
  const app = express()
  const panelOrigin = process.env.PANEL_ORIGIN?.trim()
  if (panelOrigin) {
    app.use("/api/links", (request, response, next) => {
      response.vary("Origin")
      if (request.get("Origin") !== panelOrigin) {
        next()
        return
      }
      response.set("Access-Control-Allow-Origin", panelOrigin)
      if (request.method === "OPTIONS") {
        response
          .set("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS")
          .set("Access-Control-Allow-Headers", "Authorization, Content-Type")
          .status(204)
          .end()
        return
      }
      next()
    })
  }
  app.use("/api/links", shortLinkRoutes(repository, tokenVerifier))
  app.use(shortLinkRedirect(repository))
  app.use((_request, response) => {
    response.status(404).json(failure("Rota não encontrada"))
  })
  app.use(handleError)
  return app
}

export function createAppForStage(stage: string | undefined): Express {
  if (stage === "LOCAL") {
    return createApp(new InMemoryShortLinkRepository(), localTokenVerifier)
  }

  const tokenVerifier = new CognitoTokenVerifier(
    process.env.COGNITO_USER_POOL_ID ?? "",
    process.env.COGNITO_CLIENT_ID ?? "",
  )
  const tableName = process.env.DYNAMODB_TABLE_NAME?.trim()
  if (!tableName) throw new Error("Informe DYNAMODB_TABLE_NAME para configurar o DynamoDB")

  const client = DynamoDBDocumentClient.from(new DynamoDBClient({}))
  return createApp(new DynamoDbShortLinkRepository(client, tableName), tokenVerifier)
}
