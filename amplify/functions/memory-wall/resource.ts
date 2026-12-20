import { defineFunction } from '@aws-amplify/backend';

export const memoryWall = defineFunction({
  name: 'memory-wall',
  entry: './handler.ts',
  runtime: 20,
  timeoutSeconds: 20,
  memoryMB: 256,
});
