export interface TokenVerifier {
  verify(token: string): Promise<{ sub: string }>
}
