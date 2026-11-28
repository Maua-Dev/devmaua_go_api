import type { UpdateShortLinkRequest } from "@/features/short-links/dtos/update-short-link.request"
import type { ShortLinkRepository } from "@/features/short-links/interfaces/short-link-repository"
import type { ShortLink } from "@/features/short-links/models/short-link"
import { getShortLink } from "@/features/short-links/usecases/get-short-link"
import { Output } from "@/shared/dtos/output"

export function updateShortLink(
  request: UpdateShortLinkRequest,
  repository: ShortLinkRepository,
  alias: string,
  subject: string,
): Output<ShortLink> {
  const output = getShortLink(repository, alias)
  if (!output.isSuccess) return output

  const current = output.value
  const next = { ...current, ...request }
  if (
    next.alias === current.alias &&
    next.destinationUrl === current.destinationUrl &&
    next.description === current.description
  )
    return Output.succeeded(current)

  next.updatedAt = new Date().toISOString()
  next.updatedBy = subject
  const result = repository.replace(next, alias)
  if (result === "conflict") return Output.failed(409, "Este alias já está em uso.")
  if (result === "missing") return Output.failed(404, "Link curto não encontrado.")
  return Output.succeeded(next)
}
