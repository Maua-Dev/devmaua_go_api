import {
  ConditionalCheckFailedException,
  TransactionCanceledException,
} from "@aws-sdk/client-dynamodb"
import {
  DeleteCommand,
  type DynamoDBDocumentClient,
  GetCommand,
  paginateScan,
  PutCommand,
  TransactWriteCommand,
} from "@aws-sdk/lib-dynamodb"
import type {
  ReplaceShortLinkResult,
  ShortLinkRepository,
} from "@/features/short-links/interfaces/short-link-repository"
import type { ShortLink } from "@/features/short-links/models/short-link"

const availableAlias = {
  ConditionExpression: "attribute_not_exists(#alias)",
  ExpressionAttributeNames: { "#alias": "alias" },
}

function toShortLink(item: Record<string, unknown>): ShortLink {
  const { alias, destinationUrl, description, createdAt, updatedAt } = item as ShortLink
  return { alias, destinationUrl, description, createdAt, updatedAt }
}

export class DynamoDbShortLinkRepository implements ShortLinkRepository {
  constructor(
    private readonly client: DynamoDBDocumentClient,
    private readonly tableName: string,
  ) {}

  async find(alias: string): Promise<ShortLink | undefined> {
    const { Item } = await this.client.send(
      new GetCommand({ TableName: this.tableName, Key: { alias }, ConsistentRead: true }),
    )
    return Item ? toShortLink(Item) : undefined
  }

  async list(): Promise<ShortLink[]> {
    const links: ShortLink[] = []
    for await (const page of paginateScan(
      { client: this.client },
      { TableName: this.tableName, ConsistentRead: true },
    )) {
      for (const item of page.Items ?? []) links.push(toShortLink(item))
    }
    return links
  }

  async insert(link: ShortLink): Promise<boolean> {
    try {
      await this.client.send(
        new PutCommand({ TableName: this.tableName, Item: link, ...availableAlias }),
      )
      return true
    } catch (error) {
      if (error instanceof ConditionalCheckFailedException) return false
      throw error
    }
  }

  async replace(link: ShortLink, previous: ShortLink): Promise<ReplaceShortLinkResult> {
    const attributes = Object.entries(previous)
    const previousVersion = {
      ConditionExpression: attributes.map(([name]) => `#${name} = :${name}`).join(" AND "),
      ExpressionAttributeNames: Object.fromEntries(attributes.map(([name]) => [`#${name}`, name])),
      ExpressionAttributeValues: Object.fromEntries(
        attributes.map(([name, value]) => [`:${name}`, value]),
      ),
      ReturnValuesOnConditionCheckFailure: "ALL_OLD" as const,
    }

    try {
      if (link.alias === previous.alias) {
        await this.client.send(
          new PutCommand({ TableName: this.tableName, Item: link, ...previousVersion }),
        )
      } else {
        await this.client.send(
          new TransactWriteCommand({
            TransactItems: [
              {
                Delete: {
                  TableName: this.tableName,
                  Key: { alias: previous.alias },
                  ...previousVersion,
                },
              },
              { Put: { TableName: this.tableName, Item: link, ...availableAlias } },
            ],
          }),
        )
      }
      return "updated"
    } catch (error) {
      if (error instanceof ConditionalCheckFailedException) {
        return error.Item ? "changed" : "missing"
      }
      if (error instanceof TransactionCanceledException) {
        const [source, destination] = error.CancellationReasons ?? []
        if (source?.Code === "ConditionalCheckFailed") {
          return source.Item ? "changed" : "missing"
        }
        if (destination?.Code === "ConditionalCheckFailed") return "conflict"
        if (source?.Code === "TransactionConflict" || destination?.Code === "TransactionConflict")
          return "changed"
      }
      throw error
    }
  }

  async remove(alias: string): Promise<boolean> {
    const { Attributes } = await this.client.send(
      new DeleteCommand({ TableName: this.tableName, Key: { alias }, ReturnValues: "ALL_OLD" }),
    )
    return Attributes !== undefined
  }
}
