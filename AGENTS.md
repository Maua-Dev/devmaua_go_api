# Dev. Community Mauá Shortlinks API

Este repositório contém a API do serviço de links curtos da Dev. Community Mauá.

## Organização do backend

Organize o código por funcionalidade em `src/features/<feature>/`, com um arquivo por caso de uso. A feature de links curtos fica em `src/features/short-links/`.

- `models/` guarda entidades de domínio persistidas, como `ShortLink`.
- `dtos/` guarda contratos de entrada e de saída definidos com `type`. Use `*.request.ts` e nomes terminados em `Request` para entradas. Use `*.response.ts` e nomes terminados em `Response` quando a saída tiver formato próprio. Listagem e busca compartilham `paginated-short-links.response.ts` e o tipo `PaginatedShortLinksResponse`.
- `usecases/` concentra as regras de cada operação. Use nomes como `create-short-link.ts` e a própria assinatura tipada da função como contrato.
- `routes/` registra rotas Express, valida entradas HTTP, chama casos de uso e monta respostas. O wrapper `ApiResponse<T>` fica em `src/shared/http/`.
- `interfaces/` guarda contratos de dependências, como `short-link-repository.ts`, que exporta `ShortLinkRepository`. Use PascalCase no nome da interface, sem prefixo `I`, e kebab-case no arquivo, sem sufixo `.interface.ts`.
- `repositories/` guarda implementações do contrato de persistência, como `in-memory-short-link.repository.ts`.

Em `src/shared/auth/`, mantenha o middleware Express em `authenticate.ts`, o contrato `TokenVerifier` em `interfaces/token-verifier.ts` e a implementação Cognito em `services/cognito-token-verifier.ts`.

`src/server.ts` lê o estágio e inicia o servidor. Em `src/app.ts`, `createAppForStage` resolve as dependências padrão e `createApp` recebe as dependências para montar a aplicação Express.

Separe testes em `tests/unit/` e `tests/integration/`. Testes unitários isolam o comportamento com mocks das dependências. Testes de integração exercitam o fluxo HTTP completo com verificador Cognito mockado e repositório em memória isolado por teste.
