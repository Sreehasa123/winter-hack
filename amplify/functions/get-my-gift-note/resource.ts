import { defineFunction } from '@aws-amplify/backend';

export const getMyGiftNote = defineFunction({
  name: 'get-my-gift-note',
  entry: './handler.ts',
  runtime: 20,
  timeoutSeconds: 15,
  memoryMB: 256,
});
