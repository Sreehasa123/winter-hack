import { defineFunction } from '@aws-amplify/backend';

export const runDraw = defineFunction({
  name: 'run-draw',
  entry: './handler.ts',
  runtime: 20,
  timeoutSeconds: 30,
  memoryMB: 512,
});
