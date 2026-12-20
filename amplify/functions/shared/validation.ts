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

export const mysteryGuessSchema = z.object({
  exchangeId: z.string().min(1).max(128),
  guessedUserId: z.string().min(1).max(128),
});

const isoDateString = z
  .string()
  .min(1)
  .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid ISO date/time');

export const mysteryConfigUpdateSchema = z.object({
  exchangeId: z.string().min(1).max(128),
  enabled: z.boolean(),
  clue1UnlockAt: isoDateString,
  clue2UnlockAt: isoDateString,
  clue3UnlockAt: isoDateString,
  clue4UnlockAt: isoDateString,
  revealAt: isoDateString,
});

export const mysteryResetSchema = z.object({
  exchangeId: z.string().min(1).max(128),
  confirm: z.literal(true),
});

export const memoryCategorySchema = z.enum([
  'CHILDHOOD',
  'CELEBRATION',
  'SCHOOL_COLLEGE',
  'HOBBIES',
  'MEDIA_GAMES',
  'ACHIEVEMENT',
  'FAVOURITE_PLACES',
  'HAPPY_THINGS',
  'WISH_DREAM',
]);

export const memoryInputSchema = z.object({
  exchangeId: z.string().min(1).max(128),
  title: z.string().trim().min(2, 'Memory title must be at least 2 characters').max(100),
  description: z
    .string()
    .trim()
    .min(5, 'Share a little detail about this memory (at least 5 characters)')
    .max(1200),
  category: memoryCategorySchema,
  imageDataUrl: z
    .string()
    .max(400_000, 'Image payload is too large (max ~300KB)')
    .refine(
      (v) =>
        v === '' ||
        v.startsWith('data:image/') ||
        v.startsWith('https://') ||
        v.startsWith('http://'),
      'Image must be a valid uploaded image or http(s) URL',
    )
    .optional(),
  interests: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
  budgetPreference: z.number().positive('Budget preference must be positive').max(100000).optional(),
  shareForRecommendations: z.boolean().default(true),
});

export const memoryApprovalSchema = z.object({
  exchangeId: z.string().min(1).max(128),
  approvedForSanta: z.boolean(),
});

export const memoryWallPostTypeSchema = z.enum([
  'GIFT_PHOTO',
  'THANK_YOU_NOTE',
  'EVENT_MEMORY',
  'GROUP_PICTURE',
]);

export const memoryWallPhaseSchema = z.enum([
  'CHRISTMAS_EVE',
  'CHRISTMAS_CELEBRATION',
  'SPECIAL_MOMENTS',
  'AFTER_CELEBRATION',
]);

export const memoryReactionTypeSchema = z.enum(['LOVE', 'CHRISTMAS', 'FUNNY', 'MAGICAL']);

const ALLOWED_WALL_IMAGE_PREFIXES = [
  'data:image/jpeg;base64,',
  'data:image/jpg;base64,',
  'data:image/png;base64,',
  'data:image/webp;base64,',
  'data:image/svg+xml;',
];

export const memoryWallPostInputSchema = z.object({
  exchangeId: z.string().min(1).max(128),
  type: memoryWallPostTypeSchema,
  title: z.string().trim().min(2, 'Title must be at least 2 characters').max(120),
  caption: z.string().trim().min(2, 'Caption must be at least 2 characters').max(1200),
  reactionNote: z.string().trim().max(300).optional(),
  imageUrl: z
    .string()
    .max(700_000, 'Image exceeds max allowed size (~500 KB)')
    .refine(
      (v) =>
        v === '' ||
        v.startsWith('https://') ||
        v.startsWith('http://') ||
        ALLOWED_WALL_IMAGE_PREFIXES.some((prefix) => v.toLowerCase().startsWith(prefix)),
      'Only JPG, JPEG, PNG, and WEBP images are supported',
    )
    .optional(),
  eventDate: z
    .string()
    .min(1)
    .refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid event date'),
  timelinePhase: memoryWallPhaseSchema,
  taggedUserIds: z.array(z.string().min(1).max(128)).max(25).default([]),
  consentConfirmed: z.boolean().default(true),
  mentionSecretSanta: z.boolean().default(false),
  includeInAlbum: z.boolean().default(true),
});

export const memoryWallReactionSchema = z.object({
  exchangeId: z.string().min(1).max(128),
  reaction: memoryReactionTypeSchema,
});

export const memoryWallCommentSchema = z.object({
  exchangeId: z.string().min(1).max(128),
  text: z.string().trim().min(1, 'Comment cannot be empty').max(400),
});

export const memoryWallModerationSchema = z.object({
  exchangeId: z.string().min(1).max(128),
  action: z.enum(['HIDE_FOR_ME', 'REPORT', 'MODERATE_HIDE', 'MODERATE_RESTORE']),
  reason: z.string().trim().max(250).optional(),
});

export const deliveryStatusSchema = z.enum([
  'GIFT_PREPARED',
  'GIFT_PACKED',
  'GIFT_DISPATCHED',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
]);

export const deliveryStatusUpdateSchema = z.object({
  exchangeId: z.string().min(1).max(128),
  trackingId: z.string().min(4).max(64),
  status: deliveryStatusSchema,
  progressPercent: z.number().min(0).max(100).optional(),
  locationLabel: z.string().trim().min(2).max(120).optional(),
  note: z.string().trim().max(300).optional(),
  courierName: z.string().trim().min(2).max(80).optional(),
  isDelayed: z.boolean().optional(),
  delayReason: z.string().trim().max(240).optional(),
});

export const deliveryConfirmSchema = z.object({
  exchangeId: z.string().min(1).max(128),
  trackingId: z.string().min(4).max(64),
  feedback: z.string().trim().max(400).optional(),
});
