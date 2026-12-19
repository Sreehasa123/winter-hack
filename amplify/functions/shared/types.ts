export type ExchangeStatus = 'OPEN' | 'DRAWN' | 'REVEAL_OPEN' | 'CLOSED';
export type ParticipantStatus = 'INVITED' | 'JOINED' | 'ACTIVE' | 'DROPPED';
export type RepairStrategy = 'DIRECT' | 'SWAP_CHAIN' | 'FULL_REDRAW';
export type LetterSignaturePolicy = 'GIVER_CHOICE' | 'ALWAYS_ANONYMOUS' | 'ALWAYS_REVEAL';
export type SignatureMode = 'ANONYMOUS' | 'REVEAL';
export type GiftNoteStatus = 'DRAFT' | 'READY' | 'DELIVERED';

export interface ExchangeRecord {
  id: string;
  name: string;
  organizerId: string;
  budgetAmount: number;
  currency: string;
  exchangeDate: string;
  inviteCode: string;
  status: ExchangeStatus;
  drawVersion: number;
  singleCycleMode: boolean;
  letterSignaturePolicy: LetterSignaturePolicy;
  revealOpenAt?: string;
  createdAt: string;
}

export interface ParticipantRecord {
  id: string;
  exchangeId: string;
  userId: string;
  displayName: string;
  email: string;
  city: string;
  status: ParticipantStatus;
  wishlistReady: boolean;
  letterWritten: boolean;
  ribbonColor: string;
  joinedAt: string;
}

export interface MemberRosterView {
  id: string;
  exchangeId: string;
  userId: string;
  displayName: string;
  city: string;
  status: ParticipantStatus;
  wishlistReady: boolean;
  letterWritten: boolean;
  ribbonColor: string;
  joinedAt: string;
  email?: string;
}

export interface WishlistItem {
  id: string;
  title: string;
  url?: string;
  note?: string;
}

export interface WishlistRecord {
  id: string;
  exchangeId: string;
  userId: string;
  items: WishlistItem[];
  sizesAndAllergies: string;
  updatedAt: string;
}

export interface ForbiddenPairInput {
  userAId: string;
  userBId: string;
}

export interface ForbiddenPairRecord extends ForbiddenPairInput {
  id: string;
  exchangeId: string;
}

export interface AssignmentRecord {
  exchangeId: string;
  giverId: string;
  receiverId: string;
  drawVersion: number;
  boughtItemIds?: string[];
  updatedAt: string;
}

export interface GiftNoteRecord {
  exchangeId: string;
  giverId: string;
  receiverId: string;
  body: string;
  signatureMode: SignatureMode;
  giftDescription?: string;
  status: GiftNoteStatus;
  thankYouText?: string;
  thankYouAt?: string;
  needsReaddressing?: boolean;
  reportedAt?: string;
  reportReason?: string;
  createdAt: string;
  updatedAt: string;
  openedAt?: string;
}

export interface AuditLogRecord {
  id: string;
  exchangeId: string;
  eventType:
    | 'EXCHANGE_CREATED'
    | 'PARTICIPANT_JOINED'
    | 'DRAW_COMPLETED'
    | 'DROPOUT_REPAIRED'
    | 'PARTICIPANT_REMOVED_PRE_DRAW'
    | 'ORGANIZER_TRANSFERRED'
    | 'GIFTS_OPENED'
    | 'MESSAGE_REPORTED';
  details: string;
  timestamp: string;
}

export interface GiftQuestionRecord {
  id: string;
  exchangeId: string;
  recipientId: string;
  questionText: string;
  answerText?: string;
  reportedAt?: string;
  createdAt: string;
  answeredAt?: string;
}

export interface FeasibilityResult {
  feasible: boolean;
  reason?: string;
  blockingParticipantIds?: string[];
}

export interface DrawResult {
  assignments: Record<string, string>;
  singleCycle: boolean;
}

export interface RepairResult {
  assignments: Record<string, string>;
  affectedGiverIds: string[];
  affectedCount: number;
  strategy: RepairStrategy;
  newOrganizerId?: string;
}
