export type ExchangeStatus = 'OPEN' | 'DRAWN' | 'CLOSED';
export type ParticipantStatus = 'ACTIVE' | 'DROPPED';
export type RepairStrategy = 'DIRECT' | 'SWAP_CHAIN' | 'FULL_REDRAW';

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
  ribbonColor: string;
  joinedAt: string;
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
  updatedAt: string;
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
    | 'ORGANIZER_TRANSFERRED';
  details: string;
  timestamp: string;
}

export interface GiftQuestionRecord {
  id: string;
  exchangeId: string;
  recipientId: string;
  questionText: string;
  answerText?: string;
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
