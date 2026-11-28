# devmaua_go_api

Dev. Community Mauá Shortlinks API

## Executar localmente

Instale o [Bun](https://bun.sh/) e rode `bun install`. Configure
`COGNITO_USER_POOL_ID` e `COGNITO_CLIENT_ID` no ambiente ou em um arquivo
`.env`, e inicie com `bun run start`. A porta padrão é 3000 e pode ser
alterada por `PORT`.

As rotas administrativas exigem um access token do app client configurado.
Use um User Pool exclusivo para membros, pois todos os usuários autenticados
podem gerenciar qualquer link. Os dados ficam em memória e são descartados
quando o processo reinicia.

Rode `bun run typecheck` para verificar os tipos e `bun test` para executar
os testes. Os testes HTTP usam uma porta local dinâmica e um verificador de
token simulado.

Rode `bun run lint` para verificar o código com Biome e `bun run format:check`
para conferir a formatação com Prettier. Use `bun run format` para formatar.
