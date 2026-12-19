import { SendEmailCommand, SESv2Client } from '@aws-sdk/client-sesv2';
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { ddb, GetCommand, QueryCommand } from '../shared/ddb';
import {
  getAuthenticatedCaller,
  jsonResponse,
  logger,
  parseJsonBody,
  recordBusinessMetric,
} from '../shared/security';
import type { ExchangeRecord, ParticipantRecord } from '../shared/types';
import { sendNotificationSchema } from '../shared/validation';

const ses = new SESv2Client({});
const SES_FROM_EMAIL = process.env.SES_FROM_EMAIL ?? '';
const APP_BASE_URL = process.env.APP_BASE_URL ?? 'https://localhost:5173';
const EXCHANGE_TABLE = process.env.EXCHANGE_TABLE_NAME!;
const PARTICIPANT_TABLE = process.env.PARTICIPANT_TABLE_NAME!;

interface AsyncNotifyPayload {
  exchangeId: string;
  type: 'INVITE_REMINDER' | 'DRAW_READY' | 'ASSIGNMENT_UPDATED' | 'GIFTS_OPENED';
  exchangeName?: string;
  recipientEmails?: string[];
}

function buildEmailContent(payload: AsyncNotifyPayload): { subject: string; bodyText: string } {
  const name = payload.exchangeName ?? 'your Secret Santa exchange';
  switch (payload.type) {
    case 'GIFTS_OPENED':
      return {
        subject: `Secret Santa, Sorted: Gifts are open for ${name}!`,
        bodyText: `It is time! The host opened the gifts for "${name}". Open ${APP_BASE_URL}/exchange/${payload.exchangeId}/draw to unwrap your gift and read your Santa letter!`,
      };
    case 'DRAW_READY':
      return {
        subject: `Secret Santa, Sorted: Your match for ${name} is ready!`,
        bodyText: `Ho ho ho! The draw for "${name}" is complete. Log in at ${APP_BASE_URL}/exchange/${payload.exchangeId}/draw to unwrap your Secret Santa match and view their private wishlist.`,
      };
    case 'ASSIGNMENT_UPDATED':
      return {
        subject: `Secret Santa, Sorted: Your recipient for ${name} has changed`,
        bodyText: `A participant left "${name}" and your match was safely updated without revealing anyone else's pairing. Open ${APP_BASE_URL}/exchange/${payload.exchangeId}/draw to see your new recipient.`,
      };
    case 'INVITE_REMINDER':
    default:
      return {
        subject: `Reminder: Join ${name} on Secret Santa, Sorted`,
        bodyText: `Don't forget to add your private wishlist for "${name}" at ${APP_BASE_URL} before the organizer runs the Secret Santa draw!`,
      };
  }
}

async function dispatchNotifications(payload: AsyncNotifyPayload): Promise<{
  sent: number;
  fallbackLogged: number;
}> {
  const recipients = [...new Set(payload.recipientEmails ?? [])];
  const { subject, bodyText } = buildEmailContent(payload);

  let sent = 0;
  let fallbackLogged = 0;

  for (const email of recipients) {
    if (!SES_FROM_EMAIL || SES_FROM_EMAIL === 'noreply@example.com') {
      logger.info('Notification logged in local/sandbox fallback mode', {
        exchangeId: payload.exchangeId,
        type: payload.type,
        mode: 'SANDBOX_LOG_FALLBACK',
      });
      fallbackLogged += 1;
      continue;
    }

    try {
      await ses.send(
        new SendEmailCommand({
          FromEmailAddress: SES_FROM_EMAIL,
          Destination: { ToAddresses: [email] },
          Content: {
            Simple: {
              Subject: { Data: subject },
              Body: { Text: { Data: bodyText } },
            },
          },
        }),
      );
      sent += 1;
    } catch {
      // Never fail a draw/repair if SES sandbox rejects an unverified recipient email
      logger.warn('SES delivery fell back to log (likely SES sandbox unverified recipient)', {
        exchangeId: payload.exchangeId,
        type: payload.type,
      });
      fallbackLogged += 1;
    }
  }

  recordBusinessMetric('NotificationsDispatched', sent + fallbackLogged);
  return { sent, fallbackLogged };
}

export const handler = async (
  event: APIGatewayProxyEventV2 | AsyncNotifyPayload,
): Promise<APIGatewayProxyStructuredResultV2 | { sent: number; fallbackLogged: number }> => {
  // Async Lambda invocation from run-draw / handle-dropout
  if (!('requestContext' in event)) {
    return dispatchNotifications(event);
  }

  // HTTP POST /exchanges/{exchangeId}/notify (organizer invite/wishlist reminder)
  const caller = getAuthenticatedCaller(event);
  if (!caller) return jsonResponse(401, { error: 'Unauthorized' });

  const rawBody = parseJsonBody(event);
  const bodyObj = typeof rawBody === 'object' && rawBody !== null ? rawBody : {};
  const exchangeId =
    event.pathParameters?.exchangeId ?? (bodyObj as Record<string, unknown>).exchangeId;
  const parsed = sendNotificationSchema.safeParse({ ...bodyObj, exchangeId });
  if (!parsed.success) {
    return jsonResponse(400, { error: 'Invalid notification payload' });
  }

  const exRes = await ddb.send(
    new GetCommand({ TableName: EXCHANGE_TABLE, Key: { id: parsed.data.exchangeId } }),
  );
  const exchange = exRes.Item as ExchangeRecord | undefined;
  if (!exchange) return jsonResponse(404, { error: 'Exchange not found' });
  if (exchange.organizerId !== caller.userId) {
    return jsonResponse(403, { error: 'Only the organizer can resend notifications' });
  }

  const partRes = await ddb.send(
    new QueryCommand({
      TableName: PARTICIPANT_TABLE,
      IndexName: 'participantsByExchange',
      KeyConditionExpression: 'exchangeId = :eid',
      ExpressionAttributeValues: { ':eid': exchange.id },
    }),
  );
  const activeEmails = ((partRes.Items ?? []) as ParticipantRecord[])
    .filter((p) => p.status === 'ACTIVE')
    .map((p) => p.email);

  const result = await dispatchNotifications({
    exchangeId: exchange.id,
    type: parsed.data.type,
    exchangeName: exchange.name,
    recipientEmails: parsed.data.recipientEmails ?? activeEmails,
  });

  return jsonResponse(200, { success: true, ...result });
};
