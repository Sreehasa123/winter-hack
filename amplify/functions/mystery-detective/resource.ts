import { defineFunction } from '@aws-amplify/backend';

export const mysteryDetective = defineFunction({
  name: 'mystery-detective',
  entry: './handler.ts',
  runtime: 20,
  timeoutSeconds: 15,
  memoryMB: 256,
});
