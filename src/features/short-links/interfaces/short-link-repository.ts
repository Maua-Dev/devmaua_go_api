import type { ShortLink } from "@/features/short-links/models/short-link"

export type ReplaceShortLinkResult = "updated" | "conflict" | "missing" | "changed"

export interface ShortLinkRepository {
  find(alias: string): Promise<ShortLink | undefined>
  list(): Promise<ShortLink[]>
  // Check and insert in one operation. Return false on conflict.
  insert(link: ShortLink): Promise<boolean>
  // Replace this version atomically. Preserve the original on conflict.
  replace(link: ShortLink, previous: ShortLink): Promise<ReplaceShortLinkResult>
  remove(alias: string): Promise<boolean>
}
