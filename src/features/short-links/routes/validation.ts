import { HttpError } from "@/shared/http/http-error"
import type { CreateShortLinkRequest } from "@/features/short-links/dtos/create-short-link.request"
import type { UpdateShortLinkRequest } from "@/features/short-links/dtos/update-short-link.request"

function fields(body: unknown): Record<string, unknown> {
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "Envie um objeto JSON")
  }
  return body as Record<string, unknown>
}

function alias(value: unknown): string {
  if (
    typeof value !== "string" ||
    value.length < 3 ||
    value.length > 64 ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*$/.test(value)
  ) {
    throw new HttpError(
      400,
      "Alias inválido. Use de 3 a 64 caracteres, com letras minúsculas ou dígitos, hífens entre grupos e barras entre segmentos",
    )
  }
  if (value.startsWith("api")) {
    throw new HttpError(400, "Alias inválido. O prefixo api é reservado")
  }
  return value
}

function destinationUrl(value: unknown): string {
  if (
    typeof value === "string" &&
    /^https?:\/\/[^/\\]/i.test(value) &&
    // biome-ignore lint/suspicious/noControlCharactersInRegex: A URL deve rejeitar caracteres de controle.
    !/[\s\u0000-\u001f\u007f\\]/.test(value)
  ) {
    const url = URL.parse(value)
    if (url && !/^go\.(?:dev\.)?devmaua\.com\.?$/.test(url.hostname)) {
      return /^[\x21-\x7e]+$/.test(value) ? value : url.href
    }
  }
  throw new HttpError(400, "Informe uma URL de destino externa com HTTP ou HTTPS")
}

function description(value: unknown): string {
  const trimmed = typeof value === "string" ? value.trim() : ""
  if (!trimmed || [...trimmed].length > 500) {
    throw new HttpError(400, "A descrição deve ter de 1 a 500 caracteres")
  }
  return trimmed
}

export function parseCreateRequest(body: unknown): CreateShortLinkRequest {
  const input = fields(body)
  const destination = destinationUrl(input.destinationUrl)
  if (!Object.hasOwn(input, "alias")) throw new HttpError(400, "Informe um alias")
  const request: CreateShortLinkRequest = {
    alias: alias(input.alias),
    destinationUrl: destination,
  }
  if (Object.hasOwn(input, "description")) request.description = description(input.description)
  return request
}

export function parseUpdateRequest(body: unknown): UpdateShortLinkRequest {
  const input = fields(body)
  const request: UpdateShortLinkRequest = {}
  if (Object.hasOwn(input, "alias")) request.alias = alias(input.alias)
  if (Object.hasOwn(input, "destinationUrl"))
    request.destinationUrl = destinationUrl(input.destinationUrl)
  if (Object.hasOwn(input, "description")) {
    request.description = input.description === null ? null : description(input.description)
  }
  if (!Object.keys(request).length) throw new HttpError(400, "Informe ao menos um campo editável")
  return request
}

export function parsePage(value: unknown): number {
  if (value === undefined) return 1
  if (typeof value === "string" && /^[0-9]+$/.test(value)) {
    const page = Number(value)
    if (Number.isSafeInteger(page) && page > 0) return page
  }
  throw new HttpError(400, "Informe um número de página inteiro e positivo")
}

export function parseSearchQuery(value: unknown): string {
  const query = typeof value === "string" ? value.trim() : ""
  if (!query) throw new HttpError(400, "Informe um termo de busca")
  return query.toLowerCase()
}
