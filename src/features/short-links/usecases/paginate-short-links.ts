import type { PaginatedShortLinksResponse } from "@/features/short-links/dtos/paginated-short-links.response"
import type { ShortLink } from "@/features/short-links/models/short-link"

const pageSize = 100

export function paginateShortLinks(links: ShortLink[], page: number): PaginatedShortLinksResponse {
  const offset = (page - 1) * pageSize
  const items = links.toSorted((left, right) =>
    Date.parse(right.updatedAt) - Date.parse(left.updatedAt) ||
    Date.parse(right.createdAt) - Date.parse(left.createdAt) ||
    (left.alias < right.alias ? -1 : Number(left.alias > right.alias)),
  ).slice(offset, offset + pageSize)
  return { items, page, hasNextPage: offset + pageSize < links.length }
}
