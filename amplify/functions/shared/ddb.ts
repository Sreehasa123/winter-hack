import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DeleteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  ScanCommand,
  TransactWriteCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';

const rawClient = new DynamoDBClient({});
export const ddb = DynamoDBDocumentClient.from(rawClient, {
  marshallOptions: {
    removeUndefinedValues: true,
  },
});

/** Removes internal DynamoDB partition and sort keys before returning records to callers. */
export function stripDynamoKeys<T extends { pk?: unknown; sk?: unknown }>(
  item: T,
): Omit<T, 'pk' | 'sk'> {
  const copy = { ...item };
  delete copy.pk;
  delete copy.sk;
  return copy;
}

export {
  DeleteCommand,
  GetCommand,
  PutCommand,
  QueryCommand,
  ScanCommand,
  TransactWriteCommand,
  UpdateCommand,
};
