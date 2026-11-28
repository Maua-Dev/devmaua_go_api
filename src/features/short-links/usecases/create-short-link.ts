import type { CreateShortLinkRequest } from "@/features/short-links/dtos/create-short-link.request"
import type { ShortLinkRepository } from "@/features/short-links/interfaces/short-link-repository"
import type { ShortLink } from "@/features/short-links/models/short-link"
import { HttpError } from "@/shared/http/http-error"

export function createShortLink(
  dependencies: { repository: ShortLinkRepository; clock: () => Date; generateAlias: () => string },
  request: CreateShortLinkRequest,
  subject: string,
): ShortLink {
  const now = dependencies.clock().toISOString()
  while (true) {
    const link: ShortLink = {
      alias: request.alias ?? dependencies.generateAlias(),
      destinationUrl: request.destinationUrl,
      description: request.description ?? null,
      createdAt: now,
      createdBy: subject,
      updatedAt: now,
      updatedBy: subject,
    }
    if (dependencies.repository.insert(link)) return link
    if (request.alias !== undefined) throw new HttpError(409, "Este alias já está em uso.")
  }
}
