import type { ShortLinkRepository } from "@/features/short-links/interfaces/short-link-repository"
import { HttpError } from "@/shared/http/http-error"

export function deleteShortLink(repository: ShortLinkRepository, alias: string): void {
  if (!repository.remove(alias)) throw new HttpError(404, "Link curto não encontrado.")
}
