import type { ShortLinkRepository } from "@/features/short-links/interfaces/short-link-repository"
import type { ShortLink } from "@/features/short-links/models/short-link"

export class InMemoryShortLinkRepository implements ShortLinkRepository {
  private readonly links = new Map<string, ShortLink>()

  find(alias: string): ShortLink | undefined {
    return this.links.get(alias)
  }

  list(): ShortLink[] {
    return [...this.links.values()]
  }

  insert(link: ShortLink): boolean {
    if (this.links.has(link.alias)) return false
    this.links.set(link.alias, link)
    return true
  }

  replace(link: ShortLink, alias: string): "updated" | "conflict" | "missing" {
    if (!this.links.has(alias)) return "missing"
    if (alias !== link.alias) {
      if (this.links.has(link.alias)) return "conflict"
      this.links.delete(alias)
    }
    this.links.set(link.alias, link)
    return "updated"
  }

  remove(alias: string): boolean {
    return this.links.delete(alias)
  }
}
