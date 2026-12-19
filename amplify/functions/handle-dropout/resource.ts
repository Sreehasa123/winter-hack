import { defineFunction } from '@aws-amplify/backend';

export const handleDropout = defineFunction({
  name: 'handle-dropout',
  entry: './handler.ts',
  runtime: 20,
  timeoutSeconds: 30,
  memoryMB: 512,
});
