import type { PaginatedShortLinksResponse } from "@/features/short-links/dtos/paginated-short-links.response"
import type { SearchShortLinksRequest } from "@/features/short-links/dtos/search-short-links.request"
import type { ShortLinkRepository } from "@/features/short-links/interfaces/short-link-repository"
import { paginateShortLinks } from "@/features/short-links/usecases/paginate-short-links"

export function searchShortLinks(
  repository: ShortLinkRepository,
  request: SearchShortLinksRequest,
): PaginatedShortLinksResponse {
  const matches = repository.list().filter(link => link.alias.includes(request.query))
  return paginateShortLinks(matches, request.page)
}
