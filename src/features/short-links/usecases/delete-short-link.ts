import type { ShortLinkRepository } from "@/features/short-links/interfaces/short-link-repository"
import { Output } from "@/shared/dtos/output"

export function deleteShortLink(repository: ShortLinkRepository, alias: string): Output<null> {
  if (!repository.remove(alias)) return Output.failed(404, "Link curto não encontrado.")
  return Output.succeeded(null, 204)
}
