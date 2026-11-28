import { randomInt } from "node:crypto"
import { createApp } from "@/app"
import { InMemoryShortLinkRepository } from "@/features/short-links/repositories/in-memory-short-link.repository"
import { CognitoTokenVerifier } from "@/shared/auth/services/cognito-token-verifier"

const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789"
const port = Number(process.env.PORT ?? 3000)
const app = createApp({
  repository: new InMemoryShortLinkRepository(),
  tokenVerifier: new CognitoTokenVerifier(
    process.env.COGNITO_USER_POOL_ID ?? "",
    process.env.COGNITO_CLIENT_ID ?? "",
  ),
  clock: () => new Date(),
  generateAlias: () => Array.from({ length: 8 }, () => alphabet[randomInt(alphabet.length)]).join(""),
})

app.listen(port, () => console.log(`API disponível na porta ${port}.`))
