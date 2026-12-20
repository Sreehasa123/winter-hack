import { defineFunction } from '@aws-amplify/backend';

export const deliveryTracker = defineFunction({
  name: 'delivery-tracker',
  entry: './handler.ts',
  runtime: 20,
  timeoutSeconds: 20,
  memoryMB: 256,
});
