import type { ListShortLinksRequest } from "@/features/short-links/dtos/list-short-links.request"
import type { PaginatedShortLinksResponse } from "@/features/short-links/dtos/paginated-short-links.response"
import type { ShortLinkRepository } from "@/features/short-links/interfaces/short-link-repository"
import { paginateShortLinks } from "@/features/short-links/usecases/paginate-short-links"

export function listShortLinks(
  repository: ShortLinkRepository,
  request: ListShortLinksRequest,
): PaginatedShortLinksResponse {
  return paginateShortLinks(repository.list(), request.page)
}
