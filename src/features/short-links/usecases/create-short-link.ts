import type { CreateShortLinkRequest } from "@/features/short-links/dtos/create-short-link.request"
import type { ShortLinkRepository } from "@/features/short-links/interfaces/short-link-repository"
import type { ShortLink } from "@/features/short-links/models/short-link"
import { Output } from "@/shared/dtos/output"

export async function createShortLink(
  request: CreateShortLinkRequest,
  repository: ShortLinkRepository,
): Promise<Output<ShortLink>> {
  const now = new Date().toISOString()
  const link: ShortLink = {
    alias: request.alias,
    destinationUrl: request.destinationUrl,
    description: request.description ?? null,
    createdAt: now,
    updatedAt: now,
  }
  if (await repository.insert(link)) return Output.succeeded(link, 201)
  return Output.failed(409, "Este alias já está em uso")
}
