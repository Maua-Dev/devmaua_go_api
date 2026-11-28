import type { ListShortLinksRequest } from "@/features/short-links/dtos/list-short-links.request"
import type { PaginatedShortLinksResponse } from "@/features/short-links/dtos/paginated-short-links.response"
import type { ShortLinkRepository } from "@/features/short-links/interfaces/short-link-repository"
import { paginateShortLinks } from "@/features/short-links/usecases/paginate-short-links"
import { Output } from "@/shared/dtos/output"

export async function listShortLinks(
  request: ListShortLinksRequest,
  repository: ShortLinkRepository,
): Promise<Output<PaginatedShortLinksResponse>> {
  return Output.succeeded(paginateShortLinks(await repository.list(), request.page))
}
