import { resolve } from "node:path"
import { App, CfnParameter, Duration, RemovalPolicy, Stack } from "aws-cdk-lib"
import {
  CfnStage,
  CorsHttpMethod,
  DomainName,
  HttpApi,
  HttpMethod,
} from "aws-cdk-lib/aws-apigatewayv2"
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
const zoneId = new CfnParameter(stack, "HostedZoneId", {
  allowedPattern: "Z[A-Z0-9]+",
})
const zone = HostedZone.fromHostedZoneAttributes(stack, "DevZone", {
  hostedZoneId: zoneId.valueAsString,
  zoneName,
})
if (stage === "prod") {
  const cognitoOrigin = process.env.COGNITO_ORIGIN || `https://auth.${zoneName}`
  if (!/^https:\/\/[a-z0-9.-]+$/i.test(cognitoOrigin)) {
    throw new Error("COGNITO_ORIGIN deve ser uma origem HTTPS sem barra final")
  }
  const poolId = new CfnParameter(stack, "CognitoUserPoolId", {
    allowedPattern: "us-east-1_[a-zA-Z0-9]+",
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
  for (const [name, value] of Object.entries({
    "cognito-origin": cognitoOrigin,
    "cognito-client-id": client.ref,
  })) {
    new StringParameter(stack, name, {
      parameterName: `/shortlinks/${stage}/${name}`,
      stringValue: value,
    })
  }
}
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
const integration = new HttpLambdaIntegration("Express", handler)
const api = new HttpApi(stack, "ShortLinksApi", {
  defaultIntegration: integration,
  corsPreflight: {
    allowOrigins: [panelOrigin],
    allowMethods: [
      CorsHttpMethod.GET,
      CorsHttpMethod.POST,
      CorsHttpMethod.PATCH,
      CorsHttpMethod.DELETE,
      CorsHttpMethod.OPTIONS,
    ],
    allowHeaders: ["Authorization", "Content-Type"],
  },
  defaultDomainMapping: { domainName: domain },
  disableExecuteApiEndpoint: true,
})
const defaultStage = api.defaultStage!.node.defaultChild as CfnStage
const routeSettings: Record<string, { ThrottlingRateLimit: number; ThrottlingBurstLimit: number }> =
  {}
for (const [method, path, rate, burst] of [
  [HttpMethod.GET, "/api/links", 10, 20],
  [HttpMethod.GET, "/api/links/search", 10, 20],
  [HttpMethod.GET, "/{proxy+}", 50, 100],
  [HttpMethod.POST, "/api/links", 2, 4],
  [HttpMethod.PATCH, "/api/links/{alias+}", 2, 4],
  [HttpMethod.DELETE, "/api/links/{alias+}", 2, 4],
] as const) {
  const [route] = api.addRoutes({ path, methods: [method], integration })
  defaultStage.node.addDependency(route)
  routeSettings[`${method} ${path}`] = { ThrottlingRateLimit: rate, ThrottlingBurstLimit: burst }
}
defaultStage.defaultRouteSettings = { throttlingRateLimit: 2, throttlingBurstLimit: 4 }
defaultStage.addPropertyOverride("RouteSettings", routeSettings)
new ARecord(stack, "ApiDns", {
  zone,
  recordName: apiHost,
  target: RecordTarget.fromAlias(
    new ApiGatewayv2DomainProperties(domain.regionalDomainName, domain.regionalHostedZoneId),
  ),
})

new StringParameter(stack, "api-origin", {
  parameterName: `/shortlinks/${stage}/api-origin`,
  stringValue: apiOrigin,
})
