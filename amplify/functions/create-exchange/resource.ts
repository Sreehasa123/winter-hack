import { defineFunction } from '@aws-amplify/backend';

export const createExchange = defineFunction({
  name: 'create-exchange',
  entry: './handler.ts',
  runtime: 20,
  timeoutSeconds: 15,
  memoryMB: 256,
});
