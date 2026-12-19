import { z } from 'zod';

export const forbiddenPairSchema = z.object({
  userAId: z.string().min(1).max(128),
  userBId: z.string().min(1).max(128),
});

export const createExchangeSchema = z.object({
  name: z.string().trim().min(2, 'Exchange name must be at least 2 characters').max(80),
  budgetAmount: z.number().positive('Budget must be positive').max(100000),
  currency: z.enum(['USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD']),
  exchangeDate: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid exchange date'),
  displayName: z.string().trim().min(2).max(60),
  city: z.string().trim().min(2).max(60),
  singleCycleMode: z.boolean().optional().default(false),
  letterSignaturePolicy: z
    .enum(['GIVER_CHOICE', 'ALWAYS_ANONYMOUS', 'ALWAYS_REVEAL'])
    .optional()
    .default('GIVER_CHOICE'),
  revealOpenAt: z
    .string()
    .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid scheduled reveal date')
    .optional(),
  pendingForbiddenEmails: z
    .array(
      z.object({
        emailA: z.string().email(),
        emailB: z.string().email(),
      }),
    )
    .max(50)
    .optional()
    .default([]),
});

export const joinExchangeSchema = z.object({
  inviteCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{6,24}$/, 'Invalid invite code format'),
  displayName: z.string().trim().min(2, 'Display name is required').max(60),
  city: z.string().trim().min(2, 'City is required').max(60),
});

export const updateForbiddenPairsSchema = z.object({
  exchangeId: z.string().min(1).max(128),
  pairs: z.array(forbiddenPairSchema).max(100),
});

export const runDrawSchema = z.object({
  exchangeId: z.string().min(1).max(128),
  singleCycleMode: z.boolean().optional(),
});

export const handleDropoutSchema = z.object({
  exchangeId: z.string().min(1).max(128),
  droppedUserId: z.string().min(1).max(128),
});

export const transferOrganizerSchema = z.object({
  exchangeId: z.string().min(1).max(128),
  newOrganizerId: z.string().min(1).max(128),
});

export const exchangeIdParamSchema = z.object({
  exchangeId: z.string().min(1).max(128),
});

export const wishlistUpdateSchema = z.object({
  exchangeId: z.string().min(1).max(128),
  items: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        title: z.string().trim().min(1).max(120),
        url: z
          .string()
          .trim()
          .url('Item link must be a valid URL')
          .refine(
            (u) => u.startsWith('https://') || u.startsWith('http://'),
            'URL must use http(s)',
          )
          .optional()
          .or(z.literal('')),
        note: z.string().trim().max(300).optional().or(z.literal('')),
      }),
    )
    .max(25),
  sizesAndAllergies: z.string().trim().max(500).optional().default(''),
});

export const boughtChecklistSchema = z.object({
  exchangeId: z.string().min(1).max(128),
  boughtItemIds: z.array(z.string().min(1).max(64)).max(25),
});

export const saveGiftNoteSchema = z.object({
  exchangeId: z.string().min(1).max(128),
  body: z.string().trim().max(600, 'Santa letter must be 600 characters or fewer'),
  signatureMode: z.enum(['ANONYMOUS', 'REVEAL']),
  giftDescription: z.string().trim().max(160).optional().default(''),
  status: z.enum(['DRAFT', 'READY']).optional().default('READY'),
});

export const openGiftsSchema = z.object({
  exchangeId: z.string().min(1).max(128),
  revealOpenAt: z
    .string()
    .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid reveal timestamp')
    .optional(),
});

export const sendThankYouSchema = z.object({
  exchangeId: z.string().min(1).max(128),
  thankYouText: z.string().trim().min(2, 'Thank-you note is too short').max(400),
});

export const reportMessageSchema = z.object({
  exchangeId: z.string().min(1).max(128),
  targetType: z.enum(['QUESTION', 'GIFT_NOTE']),
  targetId: z.string().min(1).max(128),
  reason: z.string().trim().min(3).max(200).optional().default('Inappropriate content'),
});

export const giftQuestionCreateSchema = z.object({
  exchangeId: z.string().min(1).max(128),
  questionText: z.string().trim().min(2).max(400),
});

export const giftQuestionAnswerSchema = z.object({
  exchangeId: z.string().min(1).max(128),
  questionId: z.string().min(1).max(128),
  answerText: z.string().trim().min(1).max(400),
});

export const sendNotificationSchema = z.object({
  exchangeId: z.string().min(1).max(128),
  type: z.enum(['INVITE_REMINDER', 'DRAW_READY', 'ASSIGNMENT_UPDATED', 'GIFTS_OPENED']),
  recipientEmails: z.array(z.string().email()).min(1).max(100).optional(),
  affectedUserIds: z.array(z.string().min(1)).optional(),
});
