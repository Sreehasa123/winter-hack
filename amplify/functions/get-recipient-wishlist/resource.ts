import { defineFunction } from '@aws-amplify/backend';

export const getRecipientWishlist = defineFunction({
  name: 'get-recipient-wishlist',
  entry: './handler.ts',
  runtime: 20,
  timeoutSeconds: 15,
  memoryMB: 256,
});
