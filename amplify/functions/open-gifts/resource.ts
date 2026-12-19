import { defineFunction } from '@aws-amplify/backend';

export const openGifts = defineFunction({
  name: 'open-gifts',
  entry: './handler.ts',
  runtime: 20,
  timeoutSeconds: 20,
  memoryMB: 256,
});
