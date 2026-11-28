import type { UpdateShortLinkRequest } from "@/features/short-links/dtos/update-short-link.request"
import type { ShortLinkRepository } from "@/features/short-links/interfaces/short-link-repository"
import type { ShortLink } from "@/features/short-links/models/short-link"
import { HttpError } from "@/shared/http/http-error"
import { getShortLink } from "@/features/short-links/usecases/get-short-link"

export function updateShortLink(
  dependencies: { repository: ShortLinkRepository; clock: () => Date },
  alias: string,
  request: UpdateShortLinkRequest,
  subject: string,
): ShortLink {
  const current = getShortLink(dependencies.repository, alias)
  const next = { ...current, ...request }
  if (next.alias === current.alias && next.destinationUrl === current.destinationUrl &&
      next.description === current.description) return current

  next.updatedAt = dependencies.clock().toISOString()
  next.updatedBy = subject
  const result = dependencies.repository.replace(alias, next)
  if (result === "conflict") throw new HttpError(409, "Este alias já está em uso.")
  if (result === "missing") throw new HttpError(404, "Link curto não encontrado.")
  return next
}
