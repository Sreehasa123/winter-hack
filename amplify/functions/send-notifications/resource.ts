import { defineFunction } from '@aws-amplify/backend';

export const sendNotifications = defineFunction({
  name: 'send-notifications',
  entry: './handler.ts',
  runtime: 20,
  timeoutSeconds: 30,
  memoryMB: 256,
});
