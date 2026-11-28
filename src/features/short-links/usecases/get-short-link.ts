import type { ShortLinkRepository } from "@/features/short-links/interfaces/short-link-repository"
import type { ShortLink } from "@/features/short-links/models/short-link"
import { HttpError } from "@/shared/http/http-error"

export function getShortLink(repository: ShortLinkRepository, alias: string): ShortLink {
  const link = repository.find(alias)
  if (!link) throw new HttpError(404, "Link curto não encontrado.")
  return link
}
