# devmaua_go_api

Dev. Community Mauá Shortlinks API

## Executar localmente

Instale o [Bun](https://bun.sh/) e rode `bun install`. Crie um `.env` na raiz
do backend com `STAGE=LOCAL` e inicie com `bun run start`. A API escuta em
`http://127.0.0.1:3000` por padrão. Use `PORT` para alterar a porta.

No modo local, use `Authorization: Bearer dev-token` para criar, editar ou
excluir links.
Listagem, busca e redirecionamento são públicos.

Os links ficam em memória no modo local e são descartados quando o processo
reinicia.

## Executar com DynamoDB e Cognito

Se `STAGE` estiver ausente ou tiver qualquer valor diferente de `LOCAL`,
configure `DYNAMODB_TABLE_NAME`, `COGNITO_USER_POOL_ID` e `COGNITO_CLIENT_ID`
no ambiente e inicie com `bun run start`. A tabela precisa da chave de partição
`alias` do tipo string. Ao rodar fora do Lambda, configure também `AWS_REGION`
e credenciais com acesso à tabela.

Criação, edição e exclusão exigem um access token do app client configurado.
Em `dev`, o Shortlinks usa o User Pool do Portal Interno. Qualquer conta
cadastrada nesse pool pode gerenciar links ao entrar pelo app client do Shortlinks.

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
- `COGNITO_USER_POOL_ID` com o ID do User Pool do Portal Interno em `us-east-1`,
  associado a `auth.dev.devmaua.com`.

A região precisa do bootstrap padrão do CDK. A role de deploy precisa assumir
as roles de deploy e publicação de assets do bootstrap e consultar stacks e
tabelas para a checagem do primeiro deploy. Antes de habilitar o workflow,
confirme que nenhuma stack SAM ou tabela do Shortlinks precisa ser preservada
na conta. A checagem automática reconhece recursos pelo nome.

Publique a API antes do painel. A stack cria o app client público e disponibiliza
`api-origin`, `cognito-origin` e `cognito-client-id` sob `/shortlinks/dev/` no
SSM Parameter Store. A tabela DynamoDB é retida em remoções e substituições
pela stack.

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
os testes. Os testes HTTP usam uma porta local dinâmica e um verificador de
token simulado.

Com Node.js 24, rode `bun run test:lambda` para testar o bundle da Lambda
com um evento do API Gateway.

Rode `bun run lint` para verificar o código com Biome e `bun run format:check`
para conferir a formatação com Prettier. Use `bun run format` para formatar.
