import { defineBackend } from '@aws-amplify/backend';
import { RemovalPolicy } from 'aws-cdk-lib';
import * as apigwv2 from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpUserPoolAuthorizer } from 'aws-cdk-lib/aws-apigatewayv2-authorizers';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as kms from 'aws-cdk-lib/aws-kms';
import * as logs from 'aws-cdk-lib/aws-logs';
import { auth } from './auth/resource';
import { data } from './data/resource';
import { createExchange } from './functions/create-exchange/resource';
import { getMyAssignment } from './functions/get-my-assignment/resource';
import { getMyGiftNote } from './functions/get-my-gift-note/resource';
import { getRecipientWishlist } from './functions/get-recipient-wishlist/resource';
import { handleDropout } from './functions/handle-dropout/resource';
import { joinExchange } from './functions/join-exchange/resource';
import { listMembers } from './functions/list-members/resource';
import { openGifts } from './functions/open-gifts/resource';
import { runDraw } from './functions/run-draw/resource';
import { saveGiftNote } from './functions/save-gift-note/resource';
import { sendNotifications } from './functions/send-notifications/resource';
import { sendThankYou } from './functions/send-thank-you/resource';

const backend = defineBackend({
  auth,
  data,
  createExchange,
  joinExchange,
  runDraw,
  getMyAssignment,
  handleDropout,
  getRecipientWishlist,
  sendNotifications,
  listMembers,
  saveGiftNote,
  openGifts,
  getMyGiftNote,
  sendThankYou,
});

// Harden Cognito: disable unauthenticated guest identities & enforce strong passwords
const { cfnUserPool, cfnIdentityPool } = backend.auth.resources.cfnResources;
cfnIdentityPool.allowUnauthenticatedIdentities = false;
cfnUserPool.policies = {
  passwordPolicy: {
    minimumLength: 10,
    requireLowercase: true,
    requireUppercase: true,
    requireNumbers: true,
    requireSymbols: true,
  },
};

// Isolated KMS-encrypted DynamoDB Assignment and GiftNote tables: NEVER exposed via AppSync/client models
const secretStack = backend.createStack('SecretAssignmentStack');
const assignmentKmsKey = new kms.Key(secretStack, 'AssignmentTableKey', {
  enableKeyRotation: true,
  description: 'KMS key encrypting Secret Santa Assignment and GiftNote tables at rest',
});

const assignmentTable = new dynamodb.Table(secretStack, 'AssignmentTable', {
  partitionKey: { name: 'exchangeId', type: dynamodb.AttributeType.STRING },
  sortKey: { name: 'giverId', type: dynamodb.AttributeType.STRING },
  billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
  encryption: dynamodb.TableEncryption.CUSTOMER_MANAGED,
  encryptionKey: assignmentKmsKey,
  pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: true },
  removalPolicy: RemovalPolicy.DESTROY,
});

const giftNoteTable = new dynamodb.Table(secretStack, 'GiftNoteTable', {
  partitionKey: { name: 'exchangeId', type: dynamodb.AttributeType.STRING },
  sortKey: { name: 'giverId', type: dynamodb.AttributeType.STRING },
  billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
  encryption: dynamodb.TableEncryption.CUSTOMER_MANAGED,
  encryptionKey: assignmentKmsKey,
  pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: true },
  removalPolicy: RemovalPolicy.DESTROY,
});

giftNoteTable.addGlobalSecondaryIndex({
  indexName: 'giftNoteByReceiver',
  partitionKey: { name: 'exchangeId', type: dynamodb.AttributeType.STRING },
  sortKey: { name: 'receiverId', type: dynamodb.AttributeType.STRING },
  projectionType: dynamodb.ProjectionType.ALL,
});

const tables = backend.data.resources.tables;
const exchangeTable = tables['Exchange'];
const participantTable = tables['Participant'];
const wishlistTable = tables['Wishlist'];
const forbiddenPairTable = tables['ForbiddenPair'];
const auditLogTable = tables['AuditLog'];
const giftQuestionTable = tables['GiftQuestion'];

const createExchangeFn = backend.createExchange.resources.lambda;
const joinExchangeFn = backend.joinExchange.resources.lambda;
const runDrawFn = backend.runDraw.resources.lambda;
const getMyAssignmentFn = backend.getMyAssignment.resources.lambda;
const handleDropoutFn = backend.handleDropout.resources.lambda;
const getRecipientWishlistFn = backend.getRecipientWishlist.resources.lambda;
const sendNotificationsFn = backend.sendNotifications.resources.lambda;
const listMembersFn = backend.listMembers.resources.lambda;
const saveGiftNoteFn = backend.saveGiftNote.resources.lambda;
const openGiftsFn = backend.openGifts.resources.lambda;
const getMyGiftNoteFn = backend.getMyGiftNote.resources.lambda;
const sendThankYouFn = backend.sendThankYou.resources.lambda;

// Least-privilege DynamoDB grants per Lambda
exchangeTable.grantReadWriteData(createExchangeFn);
participantTable.grantReadWriteData(createExchangeFn);
forbiddenPairTable.grantReadWriteData(createExchangeFn);
auditLogTable.grantReadWriteData(createExchangeFn);

exchangeTable.grantReadData(joinExchangeFn);
participantTable.grantReadWriteData(joinExchangeFn);
auditLogTable.grantWriteData(joinExchangeFn);

exchangeTable.grantReadWriteData(runDrawFn);
participantTable.grantReadData(runDrawFn);
forbiddenPairTable.grantReadData(runDrawFn);
auditLogTable.grantWriteData(runDrawFn);
assignmentTable.grantReadWriteData(runDrawFn);

exchangeTable.grantReadData(getMyAssignmentFn);
participantTable.grantReadData(getMyAssignmentFn);
assignmentTable.grantReadData(getMyAssignmentFn);

exchangeTable.grantReadWriteData(handleDropoutFn);
participantTable.grantReadWriteData(handleDropoutFn);
wishlistTable.grantReadWriteData(handleDropoutFn);
forbiddenPairTable.grantReadData(handleDropoutFn);
auditLogTable.grantWriteData(handleDropoutFn);
assignmentTable.grantReadWriteData(handleDropoutFn);
giftNoteTable.grantReadWriteData(handleDropoutFn);

exchangeTable.grantReadData(getRecipientWishlistFn);
participantTable.grantReadWriteData(getRecipientWishlistFn);
wishlistTable.grantReadWriteData(getRecipientWishlistFn);
assignmentTable.grantReadWriteData(getRecipientWishlistFn);
giftQuestionTable.grantReadWriteData(getRecipientWishlistFn);

exchangeTable.grantReadData(sendNotificationsFn);
participantTable.grantReadData(sendNotificationsFn);

// New Lambdas least-privilege grants
exchangeTable.grantReadWriteData(listMembersFn);
participantTable.grantReadData(listMembersFn);
auditLogTable.grantWriteData(listMembersFn);

exchangeTable.grantReadData(saveGiftNoteFn);
participantTable.grantReadWriteData(saveGiftNoteFn);
assignmentTable.grantReadData(saveGiftNoteFn);
giftNoteTable.grantReadWriteData(saveGiftNoteFn);

exchangeTable.grantReadWriteData(openGiftsFn);
participantTable.grantReadData(openGiftsFn);
auditLogTable.grantWriteData(openGiftsFn);

exchangeTable.grantReadData(getMyGiftNoteFn);
participantTable.grantReadData(getMyGiftNoteFn);
giftNoteTable.grantReadWriteData(getMyGiftNoteFn);

exchangeTable.grantReadData(sendThankYouFn);
participantTable.grantReadData(sendThankYouFn);
assignmentTable.grantReadData(sendThankYouFn);
giftNoteTable.grantReadWriteData(sendThankYouFn);
giftQuestionTable.grantReadWriteData(sendThankYouFn);
auditLogTable.grantWriteData(sendThankYouFn);

// Allow runDraw, handleDropout, and openGifts to invoke sendNotifications asynchronously
sendNotificationsFn.grantInvoke(runDrawFn);
sendNotificationsFn.grantInvoke(handleDropoutFn);
sendNotificationsFn.grantInvoke(openGiftsFn);

// Allow sendNotifications to send transactional emails via Amazon SES
sendNotificationsFn.addToRolePolicy(
  new iam.PolicyStatement({
    actions: ['ses:SendEmail', 'ses:SendRawEmail'],
    resources: ['*'],
  }),
);

// Wire exact resource names as environment variables
const commonEnv = {
  EXCHANGE_TABLE_NAME: exchangeTable.tableName,
  PARTICIPANT_TABLE_NAME: participantTable.tableName,
  WISHLIST_TABLE_NAME: wishlistTable.tableName,
  FORBIDDEN_PAIR_TABLE_NAME: forbiddenPairTable.tableName,
  AUDIT_LOG_TABLE_NAME: auditLogTable.tableName,
  GIFT_QUESTION_TABLE_NAME: giftQuestionTable.tableName,
  ASSIGNMENT_TABLE_NAME: assignmentTable.tableName,
  GIFT_NOTE_TABLE_NAME: giftNoteTable.tableName,
};

for (const fnResource of [
  backend.createExchange,
  backend.joinExchange,
  backend.runDraw,
  backend.getMyAssignment,
  backend.handleDropout,
  backend.getRecipientWishlist,
  backend.sendNotifications,
  backend.listMembers,
  backend.saveGiftNote,
  backend.openGifts,
  backend.getMyGiftNote,
  backend.sendThankYou,
]) {
  for (const [key, val] of Object.entries(commonEnv)) {
    fnResource.addEnvironment(key, val);
  }
}

backend.runDraw.addEnvironment('SEND_NOTIFICATIONS_FN_NAME', sendNotificationsFn.functionName);
backend.handleDropout.addEnvironment(
  'SEND_NOTIFICATIONS_FN_NAME',
  sendNotificationsFn.functionName,
);
backend.openGifts.addEnvironment('SEND_NOTIFICATIONS_FN_NAME', sendNotificationsFn.functionName);
backend.sendNotifications.addEnvironment(
  'SES_FROM_EMAIL',
  process.env.SES_FROM_EMAIL ?? 'noreply@example.com',
);
backend.sendNotifications.addEnvironment(
  'APP_BASE_URL',
  process.env.APP_BASE_URL ?? 'http://localhost:5173',
);

// API Gateway HTTP API with Cognito JWT Authorizer, throttling, and KMS-encrypted access logs
const apiStack = backend.createStack('SecretSantaApiStack');
const { userPool, userPoolClient } = backend.auth.resources;

const logKey = new kms.Key(apiStack, 'ApiAccessLogKey', { enableKeyRotation: true });
logKey.addToResourcePolicy(
  new iam.PolicyStatement({
    principals: [new iam.ServicePrincipal(`logs.${apiStack.region}.amazonaws.com`)],
    actions: [
      'kms:Encrypt*',
      'kms:Decrypt*',
      'kms:ReEncrypt*',
      'kms:GenerateDataKey*',
      'kms:Describe*',
    ],
    resources: ['*'],
    conditions: {
      ArnLike: {
        'kms:EncryptionContext:aws:logs:arn': `arn:aws:logs:${apiStack.region}:${apiStack.account}:log-group:*`,
      },
    },
  }),
);

const accessLogs = new logs.LogGroup(apiStack, 'HttpApiAccessLogs', {
  encryptionKey: logKey,
  retention: logs.RetentionDays.ONE_MONTH,
  removalPolicy: RemovalPolicy.DESTROY,
});

const jwtAuthorizer = new HttpUserPoolAuthorizer('CognitoJwtAuthorizer', userPool, {
  userPoolClients: [userPoolClient],
});

const httpApi = new apigwv2.HttpApi(apiStack, 'SecretSantaHttpApi', {
  corsPreflight: {
    allowOrigins: ['http://localhost:5173', 'http://127.0.0.1:5173', 'https://*.amplifyapp.com'],
    allowMethods: [
      apigwv2.CorsHttpMethod.GET,
      apigwv2.CorsHttpMethod.POST,
      apigwv2.CorsHttpMethod.PUT,
      apigwv2.CorsHttpMethod.OPTIONS,
    ],
    allowHeaders: ['authorization', 'content-type'],
  },
  defaultAuthorizer: jwtAuthorizer,
});

const createIntegration = new HttpLambdaIntegration('CreateExchangeIntegration', createExchangeFn);
const joinIntegration = new HttpLambdaIntegration('JoinExchangeIntegration', joinExchangeFn);
const drawIntegration = new HttpLambdaIntegration('RunDrawIntegration', runDrawFn);
const assignmentIntegration = new HttpLambdaIntegration(
  'GetAssignmentIntegration',
  getMyAssignmentFn,
);
const dropoutIntegration = new HttpLambdaIntegration('HandleDropoutIntegration', handleDropoutFn);
const wishlistIntegration = new HttpLambdaIntegration(
  'WishlistIntegration',
  getRecipientWishlistFn,
);
const notifyIntegration = new HttpLambdaIntegration('NotifyIntegration', sendNotificationsFn);
const membersIntegration = new HttpLambdaIntegration('ListMembersIntegration', listMembersFn);
const saveNoteIntegration = new HttpLambdaIntegration('SaveGiftNoteIntegration', saveGiftNoteFn);
const openGiftsIntegration = new HttpLambdaIntegration('OpenGiftsIntegration', openGiftsFn);
const getNoteIntegration = new HttpLambdaIntegration('GetGiftNoteIntegration', getMyGiftNoteFn);
const thankYouIntegration = new HttpLambdaIntegration('SendThankYouIntegration', sendThankYouFn);

httpApi.addRoutes({
  path: '/exchanges',
  methods: [apigwv2.HttpMethod.GET, apigwv2.HttpMethod.POST],
  integration: createIntegration,
});
httpApi.addRoutes({
  path: '/exchanges/{exchangeId}',
  methods: [apigwv2.HttpMethod.GET],
  integration: createIntegration,
});
httpApi.addRoutes({
  path: '/exchanges/{exchangeId}/rotate-invite',
  methods: [apigwv2.HttpMethod.POST],
  integration: createIntegration,
});
httpApi.addRoutes({
  path: '/exchanges/{exchangeId}/forbidden-pairs',
  methods: [apigwv2.HttpMethod.PUT],
  integration: createIntegration,
});
httpApi.addRoutes({
  path: '/exchanges/{exchangeId}/members',
  methods: [apigwv2.HttpMethod.GET],
  integration: membersIntegration,
});
httpApi.addRoutes({
  path: '/exchanges/{exchangeId}/transfer-organizer',
  methods: [apigwv2.HttpMethod.POST],
  integration: membersIntegration,
});
httpApi.addRoutes({
  path: '/exchanges/join',
  methods: [apigwv2.HttpMethod.POST],
  integration: joinIntegration,
});
httpApi.addRoutes({
  path: '/exchanges/{exchangeId}/draw',
  methods: [apigwv2.HttpMethod.POST],
  integration: drawIntegration,
});
httpApi.addRoutes({
  path: '/exchanges/{exchangeId}/assignment',
  methods: [apigwv2.HttpMethod.GET],
  integration: assignmentIntegration,
});
httpApi.addRoutes({
  path: '/exchanges/{exchangeId}/dropout',
  methods: [apigwv2.HttpMethod.POST],
  integration: dropoutIntegration,
});
httpApi.addRoutes({
  path: '/exchanges/{exchangeId}/recipient-wishlist',
  methods: [apigwv2.HttpMethod.GET],
  integration: wishlistIntegration,
});
httpApi.addRoutes({
  path: '/exchanges/{exchangeId}/recipient-wishlist/bought',
  methods: [apigwv2.HttpMethod.PUT],
  integration: wishlistIntegration,
});
httpApi.addRoutes({
  path: '/exchanges/{exchangeId}/wishlist',
  methods: [apigwv2.HttpMethod.GET, apigwv2.HttpMethod.PUT],
  integration: wishlistIntegration,
});
httpApi.addRoutes({
  path: '/exchanges/{exchangeId}/qa',
  methods: [apigwv2.HttpMethod.GET, apigwv2.HttpMethod.POST],
  integration: wishlistIntegration,
});
httpApi.addRoutes({
  path: '/exchanges/{exchangeId}/qa/answer',
  methods: [apigwv2.HttpMethod.POST],
  integration: wishlistIntegration,
});
httpApi.addRoutes({
  path: '/exchanges/{exchangeId}/my-letter',
  methods: [apigwv2.HttpMethod.GET, apigwv2.HttpMethod.PUT],
  integration: saveNoteIntegration,
});
httpApi.addRoutes({
  path: '/exchanges/{exchangeId}/open-gifts',
  methods: [apigwv2.HttpMethod.POST],
  integration: openGiftsIntegration,
});
httpApi.addRoutes({
  path: '/exchanges/{exchangeId}/my-gift-note',
  methods: [apigwv2.HttpMethod.GET],
  integration: getNoteIntegration,
});
httpApi.addRoutes({
  path: '/exchanges/{exchangeId}/thank-you',
  methods: [apigwv2.HttpMethod.POST],
  integration: thankYouIntegration,
});
httpApi.addRoutes({
  path: '/exchanges/{exchangeId}/report',
  methods: [apigwv2.HttpMethod.POST],
  integration: thankYouIntegration,
});
httpApi.addRoutes({
  path: '/exchanges/{exchangeId}/notify',
  methods: [apigwv2.HttpMethod.POST],
  integration: notifyIntegration,
});

const httpStage = httpApi.defaultStage!.node.defaultChild as apigwv2.CfnStage;
httpStage.defaultRouteSettings = {
  throttlingRateLimit: 50,
  throttlingBurstLimit: 100,
};
httpStage.accessLogSettings = {
  destinationArn: accessLogs.logGroupArn,
  format: JSON.stringify({
    requestId: '$context.requestId',
    routeKey: '$context.routeKey',
    status: '$context.status',
    latencyMs: '$context.responseLatency',
  }),
};

backend.addOutput({
  custom: {
    httpApiUrl: httpApi.url!,
  },
});
