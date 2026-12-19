# devmaua_go_api

Dev. Community Mauá Shortlinks API

## Executar localmente

Instale o [Bun](https://bun.sh/) e rode `bun install`. Crie um `.env` na raiz
do backend com `STAGE=LOCAL` e inicie com `bun run start`. A API escuta em
`http://127.0.0.1:3000` por padrão. Use `PORT` para alterar a porta.

Configure `PANEL_ORIGIN` com a origem do painel para que requisições `GET` e
`HEAD` à raiz (`/`) ou a caminhos públicos sem link curto redirecionem para
ele com HTTP 302. Sem essa variável, esses caminhos retornam 404. Rotas
`/api` e `/api/*` mantêm as respostas de erro da API.

Todas as operações são públicas. Informe um alias ao criar um link curto.

Os links ficam em memória no modo local e são descartados quando o processo
reinicia.

## Executar com DynamoDB

Se `STAGE` estiver ausente ou tiver qualquer valor diferente de `LOCAL`,
configure `DYNAMODB_TABLE_NAME` no ambiente e inicie com `bun run start`.
A tabela precisa da chave de partição `alias` do tipo string. Ao rodar fora do
Lambda, configure também `AWS_REGION` e credenciais com acesso à tabela.

Listagem e busca leem todas as páginas do DynamoDB antes de ordenar e paginar
os resultados, preservando a busca por trecho do alias. O custo dessas
operações cresce com o total de links.

## Deploy na AWS

O workflow **Deploy API na AWS** publica a branch `dev` em `us-east-1`. No
GitHub Environment `dev`, restrinja o deploy à branch `dev` e configure:

- `AWS_DEPLOY_ROLE_ARN` com o ARN da role OIDC da conta dev. Restrinja o trust
  a `aud=sts.amazonaws.com` e `sub=repo:Maua-Dev/devmaua_go_api:environment:dev`.
- `HOSTED_ZONE_ID` com o ID da zona pública `dev.devmaua.com`, sem o prefixo
  `/hostedzone/`.

A região precisa do bootstrap padrão do CDK. A role de deploy precisa assumir
as roles de deploy e publicação de assets do bootstrap e consultar stacks e
tabelas para a checagem do primeiro deploy. Antes de habilitar o workflow,
confirme que nenhuma stack SAM ou tabela do Shortlinks precisa ser preservada
na conta. A checagem automática reconhece recursos pelo nome.

Publique a API antes do painel. A stack disponibiliza `api-origin` sob
`/shortlinks/dev/` no SSM Parameter Store. A tabela DynamoDB é retida em
remoções e substituições pela stack.

Os limites iniciais em `dev` são 2 requisições por segundo com rajada de 4
em cada rota de escrita, 10 com rajada de 20 nas rotas de listagem e busca
e 50 com rajada de 100 nos redirecionamentos. O API Gateway pode devolver
`429` quando o limite é atingido.

Para sintetizar localmente com Node.js 24:

```sh
bun install --frozen-lockfile
bun run build:lambda
cd iac
bun install --frozen-lockfile
bun run typecheck
bun run synth
```

### Produção

No GitHub Environment `prod`, restrinja o deploy à branch `prod`. Use
`HOSTED_ZONE_ID` da zona pública `devmaua.com` e `AWS_DEPLOY_ROLE_ARN` com a
role OIDC de produção. No trust da role, use o mesmo padrão de `dev` com
`environment:prod`.

Configure `COGNITO_USER_POOL_ID` com o User Pool do Portal Interno de produção.
A origem padrão de login é `https://auth.devmaua.com`. Se o pool usar outra
origem, configure `COGNITO_ORIGIN` no GitHub Environment `prod`.

Antes do primeiro deploy, confirme quem atende `go.devmaua.com` e onde estão
os aliases atuais. Se houver infraestrutura ativa, planeje migração dos
aliases e troca de DNS. A proteção do primeiro deploy também bloqueia uma
conta que já tenha stacks ou tabelas Shortlinks de `dev`.

Execute **Deploy API na AWS** manualmente na branch `prod`. O CDK cria
`ShortlinksApiProd` e publica os parâmetros sob `/shortlinks/prod/`. Para
sintetizar localmente, rode `SHORTLINKS_STAGE=prod bun run synth` em `iac/`.

## Verificações

Rode `bun run typecheck` para verificar os tipos e `bun test` para executar
os testes. Os testes HTTP usam uma porta local dinâmica.

Com Node.js 24, rode `bun run test:lambda` para testar o bundle da Lambda
com um evento do API Gateway.

Rode `bun run lint` para verificar o código com Biome e `bun run format:check`
para conferir a formatação com Prettier. Use `bun run format` para formatar.
