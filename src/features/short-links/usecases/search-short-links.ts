import type { PaginatedShortLinksResponse } from "@/features/short-links/dtos/paginated-short-links.response"
import type { SearchShortLinksRequest } from "@/features/short-links/dtos/search-short-links.request"
import type { ShortLinkRepository } from "@/features/short-links/interfaces/short-link-repository"
import { paginateShortLinks } from "@/features/short-links/usecases/paginate-short-links"
import { Output } from "@/shared/dtos/output"

export function searchShortLinks(
  request: SearchShortLinksRequest,
  repository: ShortLinkRepository,
): Output<PaginatedShortLinksResponse> {
  const matches = repository.list().filter(link => link.alias.includes(request.query))
  return Output.succeeded(paginateShortLinks(matches, request.page))
}
