import type { ShortLinkRepository } from "@/features/short-links/interfaces/short-link-repository"
import type { ShortLink } from "@/features/short-links/models/short-link"
import { Output } from "@/shared/dtos/output"

export async function getShortLink(
  repository: ShortLinkRepository,
  alias: string,
): Promise<Output<ShortLink>> {
  const link = await repository.find(alias)
  if (!link) return Output.failed(404, "Link curto não encontrado")
  return Output.succeeded(link)
}
