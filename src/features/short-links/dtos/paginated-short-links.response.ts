import type { ShortLink } from "@/features/short-links/models/short-link"

export type PaginatedShortLinksResponse = {
  items: ShortLink[]
  page: number
  hasNextPage: boolean
}
