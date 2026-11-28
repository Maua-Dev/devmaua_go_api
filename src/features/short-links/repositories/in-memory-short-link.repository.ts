import type {
  ReplaceShortLinkResult,
  ShortLinkRepository,
} from "@/features/short-links/interfaces/short-link-repository"
import type { ShortLink } from "@/features/short-links/models/short-link"

export class InMemoryShortLinkRepository implements ShortLinkRepository {
  private readonly links = new Map<string, ShortLink>()

  async find(alias: string): Promise<ShortLink | undefined> {
    return this.links.get(alias)
  }

  async list(): Promise<ShortLink[]> {
    return [...this.links.values()]
  }

  async insert(link: ShortLink): Promise<boolean> {
    if (this.links.has(link.alias)) return false
    this.links.set(link.alias, link)
    return true
  }

  async replace(link: ShortLink, previous: ShortLink): Promise<ReplaceShortLinkResult> {
    const current = this.links.get(previous.alias)
    if (!current) return "missing"
    if (current !== previous) return "changed"
    if (previous.alias !== link.alias) {
      if (this.links.has(link.alias)) return "conflict"
      this.links.delete(previous.alias)
    }
    this.links.set(link.alias, link)
    return "updated"
  }

  async remove(alias: string): Promise<boolean> {
    return this.links.delete(alias)
  }
}
