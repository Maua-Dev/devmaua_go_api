import type { ShortLinkRepository } from "@/features/short-links/interfaces/short-link-repository"
import { Output } from "@/shared/dtos/output"

export async function deleteShortLink(
  repository: ShortLinkRepository,
  alias: string,
): Promise<Output<null>> {
  if (!(await repository.remove(alias))) return Output.failed(404, "Link curto não encontrado")
  return Output.succeeded(null, 204)
}
