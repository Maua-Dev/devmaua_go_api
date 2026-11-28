import type { RequestHandler } from "express"
import type { TokenVerifier } from "@/shared/auth/interfaces/token-verifier"
import { failure } from "@/shared/http/api-response"

export type AuthLocals = { subject: string }

export function authenticate(verifier: TokenVerifier): RequestHandler {
  return async (request, response, next) => {
    const token = /^Bearer ([^\s]+)$/i.exec(request.get("Authorization") ?? "")?.[1]
    if (!token) {
      response
        .status(401)
        .set("WWW-Authenticate", "Bearer")
        .json(failure("Token de acesso ausente."))
      return
    }

    let subject: string
    try {
      subject = (await verifier.verify(token)).sub
    } catch {
      response
        .status(401)
        .set("WWW-Authenticate", "Bearer")
        .json(failure("Token de acesso inválido."))
      return
    }

    response.locals.subject = subject
    next()
  }
}
