# Usar AWS CDK em TypeScript no deploy

O backend e o frontend usarão AWS CDK em TypeScript em seus respectivos diretórios `iac/` para seguir o padrão de deploy da Mauá-Dev. O backend vai reaproveitar o build e o handler Lambda atuais ao migrar a definição de infraestrutura de SAM para CDK. O primeiro deploy será validado em `dev`.

O deploy do backend publica no SSM Parameter Store a origem da API, a origem do login Cognito e o ID público do app client. O workflow do frontend lê os três parâmetros do ambiente antes do build Vite, seguindo o padrão do Reservation. O primeiro deploy do backend precede o do frontend.
