import { defineFunction } from '@aws-amplify/backend';

export const memoryGifts = defineFunction({
  name: 'memory-gifts',
  entry: './handler.ts',
  runtime: 20,
  timeoutSeconds: 20,
  memoryMB: 256,
});
