import { defineFunction } from '@aws-amplify/backend';

export const listMembers = defineFunction({
  name: 'list-members',
  entry: './handler.ts',
  runtime: 20,
  timeoutSeconds: 15,
  memoryMB: 256,
});
