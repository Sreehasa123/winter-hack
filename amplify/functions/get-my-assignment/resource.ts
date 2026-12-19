import { defineFunction } from '@aws-amplify/backend';

export const getMyAssignment = defineFunction({
  name: 'get-my-assignment',
  entry: './handler.ts',
  runtime: 20,
  timeoutSeconds: 15,
  memoryMB: 256,
});
