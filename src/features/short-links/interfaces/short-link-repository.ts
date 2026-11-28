import type { ShortLink } from "@/features/short-links/models/short-link"

export interface ShortLinkRepository {
  find(alias: string): ShortLink | undefined
  list(): ShortLink[]
  // Check and insert in one operation. Return false on conflict.
  insert(link: ShortLink): boolean
  // Check the new alias and replace atomically. Preserve the original on conflict.
  replace(alias: string, link: ShortLink): "updated" | "conflict" | "missing"
  remove(alias: string): boolean
}
