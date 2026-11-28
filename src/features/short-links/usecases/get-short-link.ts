import type { ShortLinkRepository } from "@/features/short-links/interfaces/short-link-repository"
import type { ShortLink } from "@/features/short-links/models/short-link"
import { Output } from "@/shared/dtos/output"

export function getShortLink(repository: ShortLinkRepository, alias: string): Output<ShortLink> {
  const link = repository.find(alias)
  if (!link) return Output.failed(404, "Link curto não encontrado.")
  return Output.succeeded(link)
}
