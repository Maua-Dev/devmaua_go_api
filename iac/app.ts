import { resolve } from "node:path"
import { App, CfnParameter, Duration, RemovalPolicy, Stack } from "aws-cdk-lib"
import { DomainName, HttpApi } from "aws-cdk-lib/aws-apigatewayv2"
import { HttpLambdaIntegration } from "aws-cdk-lib/aws-apigatewayv2-integrations"
import { Certificate, CertificateValidation } from "aws-cdk-lib/aws-certificatemanager"
import { CfnUserPoolClient } from "aws-cdk-lib/aws-cognito"
import { AttributeType, BillingMode, Table } from "aws-cdk-lib/aws-dynamodb"
import { PolicyStatement } from "aws-cdk-lib/aws-iam"
import { Code, Function, Runtime } from "aws-cdk-lib/aws-lambda"
import { ARecord, HostedZone, RecordTarget } from "aws-cdk-lib/aws-route53"
import { ApiGatewayv2DomainProperties } from "aws-cdk-lib/aws-route53-targets"
import { StringParameter } from "aws-cdk-lib/aws-ssm"

const stage = process.env.SHORTLINKS_STAGE ?? "dev"
if (stage !== "dev" && stage !== "prod") {
  throw new Error("SHORTLINKS_STAGE deve ser dev ou prod")
}

const stack = new Stack(new App(), stage === "prod" ? "ShortlinksApiProd" : "ShortlinksApiDev", {
  env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: "us-east-1" },
})
const zoneName = stage === "prod" ? "devmaua.com" : "dev.devmaua.com"
const apiHost = `go.${zoneName}`
const apiOrigin = `https://${apiHost}`
const panelOrigin = `https://shortlinks.${zoneName}`
const cognitoOrigin = process.env.COGNITO_ORIGIN || `https://auth.${zoneName}`
if (!/^https:\/\/[a-z0-9.-]+$/i.test(cognitoOrigin)) {
  throw new Error("COGNITO_ORIGIN deve ser uma origem HTTPS sem barra final")
}
const zoneId = new CfnParameter(stack, "HostedZoneId", {
  allowedPattern: "Z[A-Z0-9]+",
})
const poolId = new CfnParameter(stack, "CognitoUserPoolId", {
  allowedPattern: "us-east-1_[a-zA-Z0-9]+",
})
const zone = HostedZone.fromHostedZoneAttributes(stack, "DevZone", {
  hostedZoneId: zoneId.valueAsString,
  zoneName,
})
const client = new CfnUserPoolClient(stack, "ShortlinksClient", {
  userPoolId: poolId.valueAsString,
  clientName: `Shortlinks ${stage}`,
  generateSecret: false,
  allowedOAuthFlowsUserPoolClient: true,
  allowedOAuthFlows: ["code"],
  allowedOAuthScopes: ["openid"],
  supportedIdentityProviders: ["COGNITO"],
  callbackUrLs: [`${panelOrigin}/`],
  logoutUrLs: [`${panelOrigin}/?saiu=1`],
  explicitAuthFlows: ["ALLOW_REFRESH_TOKEN_AUTH"],
})
const table = new Table(stack, "ShortLinksTable", {
  partitionKey: { name: "alias", type: AttributeType.STRING },
  billingMode: BillingMode.PAY_PER_REQUEST,
  removalPolicy: RemovalPolicy.RETAIN,
})
const handler = new Function(stack, "ShortLinksFunction", {
  runtime: Runtime.NODEJS_24_X,
  handler: "lambda.handler",
  code: Code.fromAsset(resolve(import.meta.dirname, "../dist")),
  timeout: Duration.seconds(10),
  memorySize: 256,
  environment: {
    DYNAMODB_TABLE_NAME: table.tableName,
    COGNITO_USER_POOL_ID: poolId.valueAsString,
    COGNITO_CLIENT_ID: client.ref,
    PANEL_ORIGIN: panelOrigin,
  },
})
handler.addToRolePolicy(
  new PolicyStatement({
    actions: ["dynamodb:GetItem", "dynamodb:Scan", "dynamodb:PutItem", "dynamodb:DeleteItem"],
    resources: [table.tableArn],
  }),
)
const certificate = new Certificate(stack, "ApiCertificate", {
  domainName: apiHost,
  validation: CertificateValidation.fromDns(zone),
})
const domain = new DomainName(stack, "ApiDomain", { domainName: apiHost, certificate })
new HttpApi(stack, "ShortLinksApi", {
  defaultIntegration: new HttpLambdaIntegration("Express", handler),
  defaultDomainMapping: { domainName: domain },
  disableExecuteApiEndpoint: true,
})
new ARecord(stack, "ApiDns", {
  zone,
  recordName: apiHost,
  target: RecordTarget.fromAlias(
    new ApiGatewayv2DomainProperties(domain.regionalDomainName, domain.regionalHostedZoneId),
  ),
})

for (const [name, value] of Object.entries({
  "api-origin": apiOrigin,
  "cognito-origin": cognitoOrigin,
  "cognito-client-id": client.ref,
})) {
  new StringParameter(stack, name, {
    parameterName: `/shortlinks/${stage}/${name}`,
    stringValue: value,
  })
}
