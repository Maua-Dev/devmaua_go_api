import { createRemoteJWKSet, jwtVerify } from "jose"
import type { TokenVerifier } from "@/shared/auth/interfaces/token-verifier"

export class CognitoTokenVerifier implements TokenVerifier {
  private readonly issuer: string
  private readonly keys: ReturnType<typeof createRemoteJWKSet>

  constructor(
    userPoolId: string,
    private readonly clientId: string,
  ) {
    const match = /^([a-z0-9-]+)_[a-zA-Z0-9]+$/.exec(userPoolId)
    if (!match || !clientId.trim()) throw new Error("Configuração do Cognito inválida.")

    const region = match[1]
    const domain = region.startsWith("cn-") ? "amazonaws.com.cn" : "amazonaws.com"
    this.issuer = `https://cognito-idp.${region}.${domain}/${userPoolId}`
    this.keys = createRemoteJWKSet(new URL(`${this.issuer}/.well-known/jwks.json`))
  }

  async verify(token: string): Promise<{ sub: string }> {
    const { payload } = await jwtVerify(token, this.keys, {
      issuer: this.issuer,
      algorithms: ["RS256"],
      requiredClaims: ["exp", "sub"],
    })
    if (payload.token_use !== "access" || payload.client_id !== this.clientId || !payload.sub) {
      throw new Error("Invalid Cognito access token")
    }
    return { sub: payload.sub }
  }
}
