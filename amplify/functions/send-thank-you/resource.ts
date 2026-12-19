import { defineFunction } from '@aws-amplify/backend';

export const sendThankYou = defineFunction({
  name: 'send-thank-you',
  entry: './handler.ts',
  runtime: 20,
  timeoutSeconds: 15,
  memoryMB: 256,
});
