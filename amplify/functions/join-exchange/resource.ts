import { defineFunction } from '@aws-amplify/backend';

export const joinExchange = defineFunction({
  name: 'join-exchange',
  entry: './handler.ts',
  runtime: 20,
  timeoutSeconds: 15,
  memoryMB: 256,
});
