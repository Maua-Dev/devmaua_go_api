import type { TokenVerifier } from "@/shared/auth/interfaces/token-verifier"

export const localTokenVerifier: TokenVerifier = {
  async verify(token) {
    if (token !== "dev-token") throw new Error("Invalid development token")
    return { sub: "local-developer" }
  },
}
