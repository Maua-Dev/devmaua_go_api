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
Use um User Pool exclusivo para membros, pois todos os usuários autenticados
podem gerenciar qualquer link.

Listagem e busca leem todas as páginas do DynamoDB antes de ordenar e paginar
os resultados, preservando a busca por trecho do alias. O custo dessas
operações cresce com o total de links.

## Deploy no AWS Lambda

Com AWS SAM CLI configurada e um User Pool e app client existentes, rode
na raiz do backend:

```sh
bun install --frozen-lockfile
bun run build:lambda
sam deploy --guided --template-file template.yaml --capabilities CAPABILITY_IAM
```

Informe `CognitoUserPoolId` e `CognitoClientId` durante o deploy. O
`template.yaml` cria a Lambda Node.js 24, a API HTTP e a tabela DynamoDB.
A tabela é retida se a stack for excluída. A URL fica no output `ApiUrl`.
Se o SAM perguntar sobre rota sem autorização no API Gateway, confirme para
permitir os redirecionamentos públicos. O Express exige Cognito nas rotas de
escrita.

## Verificações

Rode `bun run typecheck` para verificar os tipos e `bun test` para executar
os testes. Os testes HTTP usam uma porta local dinâmica e um verificador de
token simulado.

Com Node.js 24, rode `bun run test:lambda` para testar o bundle da Lambda
com um evento do API Gateway.

Rode `bun run lint` para verificar o código com Biome e `bun run format:check`
para conferir a formatação com Prettier. Use `bun run format` para formatar.
