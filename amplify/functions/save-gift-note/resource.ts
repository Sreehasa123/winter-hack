import { defineFunction } from '@aws-amplify/backend';

export const saveGiftNote = defineFunction({
  name: 'save-gift-note',
  entry: './handler.ts',
  runtime: 20,
  timeoutSeconds: 15,
  memoryMB: 256,
});
