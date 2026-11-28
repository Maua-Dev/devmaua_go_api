import type { CreateShortLinkRequest } from "@/features/short-links/dtos/create-short-link.request"
import type { ShortLinkRepository } from "@/features/short-links/interfaces/short-link-repository"
import type { ShortLink } from "@/features/short-links/models/short-link"
import { generateAlias } from "@/features/short-links/services/generate-alias"
import { Output } from "@/shared/dtos/output"

export function createShortLink(
  request: CreateShortLinkRequest,
  repository: ShortLinkRepository,
  subject: string,
): Output<ShortLink> {
  const maxAttempts = request.alias === undefined ? 3 : 1
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const alias = request.alias ?? generateAlias()
    if (repository.find(alias)) continue

    const now = new Date().toISOString()
    const link: ShortLink = {
      alias,
      destinationUrl: request.destinationUrl,
      description: request.description ?? null,
      createdAt: now,
      createdBy: subject,
      updatedAt: now,
      updatedBy: subject,
    }
    if (repository.insert(link)) return Output.succeeded(link, 201)
  }

  if (request.alias !== undefined) return Output.failed(409, "Este alias já está em uso.")
  return Output.failed(503, "Não foi possível gerar um alias disponível. Tente novamente.")
}
