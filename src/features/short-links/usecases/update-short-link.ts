import type { UpdateShortLinkRequest } from "@/features/short-links/dtos/update-short-link.request"
import type { ShortLinkRepository } from "@/features/short-links/interfaces/short-link-repository"
import type { ShortLink } from "@/features/short-links/models/short-link"
import { getShortLink } from "@/features/short-links/usecases/get-short-link"
import { Output } from "@/shared/dtos/output"

export async function updateShortLink(
  request: UpdateShortLinkRequest,
  repository: ShortLinkRepository,
  alias: string,
): Promise<Output<ShortLink>> {
  const output = await getShortLink(repository, alias)
  if (!output.isSuccess) return output

  const current = output.value
  const next = { ...current, ...request }
  if (
    next.alias === current.alias &&
    next.destinationUrl === current.destinationUrl &&
    next.description === current.description
  )
    return Output.succeeded(current)

  next.updatedAt = new Date(Math.max(Date.now(), Date.parse(current.updatedAt) + 1)).toISOString()
  const result = await repository.replace(next, current)
  if (result === "conflict") return Output.failed(409, "Este alias já está em uso")
  if (result === "missing") return Output.failed(404, "Link curto não encontrado")
  if (result === "changed") return Output.failed(409, "O link curto foi alterado. Tente novamente")
  return Output.succeeded(next)
}
