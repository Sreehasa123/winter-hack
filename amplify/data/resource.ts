import { type ClientSchema, a, defineData } from '@aws-amplify/backend';

/**
 * Amplify Data schema backed by Amazon DynamoDB.
 * Note: Assignment and GiftNote records are intentionally NOT declared here so no
 * AppSync/client endpoint can ever query pairings or Santa letters directly.
 * Both live in isolated KMS-encrypted DynamoDB tables in backend.ts.
 */
const schema = a.schema({
  Exchange: a
    .model({
      id: a.id().required(),
      name: a.string().required(),
      organizerId: a.string().required(),
      budgetAmount: a.float().required(),
      currency: a.string().required(),
      exchangeDate: a.string().required(),
      inviteCode: a.string().required(),
      status: a.enum(['OPEN', 'DRAWN', 'REVEAL_OPEN', 'CLOSED']),
      drawVersion: a.integer().required(),
      singleCycleMode: a.boolean().default(false),
      letterSignaturePolicy: a.enum(['GIVER_CHOICE', 'ALWAYS_ANONYMOUS', 'ALWAYS_REVEAL']),
      revealOpenAt: a.string(),
      createdAt: a.string().required(),
    })
    .secondaryIndexes((index) => [
      index('inviteCode').queryField('exchangeByInviteCode'),
      index('organizerId').queryField('exchangesByOrganizer'),
    ])
    .authorization((allow) => [allow.authenticated().to(['read'])]),

  Participant: a
    .model({
      id: a.id().required(),
      exchangeId: a.string().required(),
      userId: a.string().required(),
      displayName: a.string().required(),
      email: a.string().required(),
      city: a.string().required(),
      status: a.enum(['INVITED', 'JOINED', 'ACTIVE', 'DROPPED']),
      wishlistReady: a.boolean().default(false),
      letterWritten: a.boolean().default(false),
      ribbonColor: a.string().required(),
      joinedAt: a.string().required(),
    })
    .secondaryIndexes((index) => [
      index('exchangeId').queryField('participantsByExchange'),
      index('userId').queryField('participantsByUser'),
    ])
    .authorization((allow) => [allow.authenticated().to(['read'])]),

  Wishlist: a
    .model({
      id: a.id().required(),
      exchangeId: a.string().required(),
      userId: a.string().required(),
      itemsJson: a.string().required(),
      sizesAndAllergies: a.string().default(''),
      updatedAt: a.string().required(),
      owner: a.string(),
    })
    .secondaryIndexes((index) => [index('exchangeId').queryField('wishlistsByExchange')])
    .authorization((allow) => [allow.owner()]),

  ForbiddenPair: a
    .model({
      id: a.id().required(),
      exchangeId: a.string().required(),
      userAId: a.string().required(),
      userBId: a.string().required(),
    })
    .secondaryIndexes((index) => [index('exchangeId').queryField('forbiddenPairsByExchange')])
    .authorization((allow) => [allow.authenticated().to(['read'])]),

  AuditLog: a
    .model({
      id: a.id().required(),
      exchangeId: a.string().required(),
      eventType: a.string().required(),
      details: a.string().required(),
      timestamp: a.string().required(),
    })
    .secondaryIndexes((index) => [index('exchangeId').queryField('auditLogsByExchange')])
    .authorization((allow) => [allow.authenticated().to(['read'])]),

  GiftQuestion: a
    .model({
      id: a.id().required(),
      exchangeId: a.string().required(),
      recipientId: a.string().required(),
      questionText: a.string().required(),
      answerText: a.string(),
      reportedAt: a.string(),
      createdAt: a.string().required(),
      answeredAt: a.string(),
    })
    .secondaryIndexes((index) => [index('exchangeId').queryField('giftQuestionsByExchange')])
    .authorization((allow) => [allow.authenticated().to(['read'])]),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'userPool',
  },
});
