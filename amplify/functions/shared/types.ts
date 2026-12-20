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
    | 'MYSTERY_CONFIG_UPDATED'
    | 'MYSTERY_RESET'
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

export type MysteryStatus =
  | 'NOT_DRAWN'
  | 'DISABLED'
  | 'ACTIVE'
  | 'SOLVED'
  | 'REVEALED'
  | 'OUT_OF_GUESSES';

export interface MysteryScheduleConfig {
  enabled: boolean;
  clue1UnlockAt: string;
  clue2UnlockAt: string;
  clue3UnlockAt: string;
  clue4UnlockAt: string;
  revealAt: string;
  maxGuesses: number;
  updatedAt: string;
}

export interface MysteryClueItem {
  id: string;
  order: 1 | 2 | 3 | 4;
  title: string;
  unlockAt: string;
  unlocked: boolean;
  unlockedReason?: 'SCHEDULE' | 'GUESS_BONUS';
  text?: string;
}

export interface MysteryGuessRecord {
  id: string;
  guessedUserId: string;
  guessedDisplayName: string;
  isCorrect: boolean;
  createdAt: string;
}

export interface MysteryParticipantCandidate {
  userId: string;
  displayName: string;
  city: string;
  ribbonColor: string;
}

export interface MysteryRevealedSanta {
  userId: string;
  displayName: string;
  city: string;
  ribbonColor: string;
  avatarUrl?: string;
}

export interface MysteryParticipantState {
  exchangeId: string;
  exchangeName: string;
  exchangeDate: string;
  enabled: boolean;
  drawCompleted: boolean;
  drawVersion: number;
  status: MysteryStatus;
  maxGuesses: number;
  remainingGuesses: number;
  guesses: MysteryGuessRecord[];
  solved: boolean;
  clues: MysteryClueItem[];
  nextClueUnlockAt: string | null;
  revealAt: string;
  revealAuthorized: boolean;
  revealedSanta?: MysteryRevealedSanta;
  candidates: MysteryParticipantCandidate[];
}

export interface MysteryAdminStats {
  exchangeId: string;
  config: MysteryScheduleConfig;
  totalParticipants: number;
  participantsWithGuesses: number;
  totalGuessesSubmitted: number;
  solvedCount: number;
  outOfGuessesCount: number;
}

export type MemoryCategory =
  | 'CHILDHOOD'
  | 'CELEBRATION'
  | 'SCHOOL_COLLEGE'
  | 'HOBBIES'
  | 'MEDIA_GAMES'
  | 'ACHIEVEMENT'
  | 'FAVOURITE_PLACES'
  | 'HAPPY_THINGS'
  | 'WISH_DREAM';

export interface MemoryRecord {
  id: string;
  exchangeId: string;
  userId: string;
  title: string;
  description: string;
  category: MemoryCategory;
  imageDataUrl?: string;
  interests: string[];
  budgetPreference?: number;
  shareForRecommendations: boolean;
  createdAt: string;
  updatedAt: string;
}

export type MemoryGiftCategory = 'NOSTALGIA' | 'PASSION' | 'EMOTIONAL_SURPRISE';

export interface MemoryGiftSuggestion {
  id: string;
  category: MemoryGiftCategory;
  categoryLabel: string;
  giftName: string;
  description: string;
  whyThisGiftIsSpecial: string;
  matchedMemoryTitle: string;
  matchedThemes: string[];
  estimatedPrice: number;
  currency: string;
  personalizationIdeas: string[];
  visualMotif: string;
}

export interface MemorySuggestionBundle {
  exchangeId: string;
  generatedAt: string;
  source: 'gemini_ai' | 'demo_rule_engine';
  modelLabel: string;
  analyzedMemoryCount: number;
  extractedThemes: string[];
  budgetLimit: number;
  currency: string;
  approvedForSanta: boolean;
  suggestions: MemoryGiftSuggestion[];
}

export interface RecipientMemoryGiftSummary {
  available: boolean;
  source?: 'gemini_ai' | 'demo_rule_engine';
  modelLabel?: string;
  extractedThemes: string[];
  suggestions: MemoryGiftSuggestion[];
}

export type MemoryWallPostType =
  | 'GIFT_PHOTO'
  | 'THANK_YOU_NOTE'
  | 'EVENT_MEMORY'
  | 'GROUP_PICTURE';

export type MemoryReactionType = 'LOVE' | 'CHRISTMAS' | 'FUNNY' | 'MAGICAL';

export type MemoryTimelinePhase =
  | 'CHRISTMAS_EVE'
  | 'CHRISTMAS_CELEBRATION'
  | 'SPECIAL_MOMENTS'
  | 'AFTER_CELEBRATION';

export interface MemoryWallComment {
  id: string;
  authorUserId: string;
  authorName: string;
  text: string;
  createdAt: string;
}

export interface MemoryWallReport {
  userId: string;
  reason: string;
  createdAt: string;
}

export interface MemoryWallPost {
  id: string;
  exchangeId: string;
  authorUserId: string;
  authorName: string;
  type: MemoryWallPostType;
  title: string;
  caption: string;
  reactionNote?: string;
  imageUrl?: string;
  imageKey?: string;
  eventDate: string;
  timelinePhase: MemoryTimelinePhase;
  taggedUserIds: string[];
  taggedNames: string[];
  consentConfirmed: boolean;
  mentionSecretSanta: boolean;
  connectedSantaName?: string;
  includeInAlbum: boolean;
  reactions: Record<MemoryReactionType, string[]>;
  comments: MemoryWallComment[];
  hiddenByUserIds: string[];
  reports: MemoryWallReport[];
  moderatedHidden: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MemoryAlbumSection {
  phaseTitle: string;
  dateRange: string;
  narrative: string;
  highlightPostIds: string[];
}

export interface MemoryAlbumStory {
  exchangeId: string;
  title: string;
  generatedAt: string;
  source: 'gemini_ai' | 'demo_rule_engine';
  modelLabel: string;
  summary: string;
  totalMemoriesIncluded: number;
  sections: MemoryAlbumSection[];
}

export interface MemoryWallResponse {
  exchangeId: string;
  exchangeName: string;
  isOrganizer: boolean;
  myRevealAuthorized: boolean;
  mySecretSantaName?: string;
  posts: MemoryWallPost[];
  participants: Array<{ userId: string; displayName: string; city: string }>;
}

export type InAppNotificationCategory =
  | 'GIFT_STATUS'
  | 'MYSTERY_CLUE'
  | 'DELIVERY_UPDATE'
  | 'EXCHANGE_EVENT'
  | 'MEMORY_WALL';

export interface InAppNotification {
  id: string;
  userId: string;
  exchangeId?: string;
  category: InAppNotificationCategory;
  title: string;
  message: string;
  linkPath?: string;
  read: boolean;
  createdAt: string;
}

export type DeliveryStatus =
  | 'GIFT_PREPARED'
  | 'GIFT_PACKED'
  | 'GIFT_DISPATCHED'
  | 'IN_TRANSIT'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED';

export interface DeliveryCoordinate {
  lat: number;
  lng: number;
  label: string;
}

export interface DeliveryHistoryEntry {
  id: string;
  status: DeliveryStatus;
  locationLabel: string;
  note: string;
  coordinates: DeliveryCoordinate;
  timestamp: string;
}

export interface DeliveryRecord {
  id: string;
  trackingId: string;
  exchangeId: string;
  giverId: string;
  recipientId: string;
  recipientName: string;
  status: DeliveryStatus;
  progressPercent: number;
  pickup: DeliveryCoordinate;
  destination: DeliveryCoordinate;
  currentLocation: DeliveryCoordinate;
  routeWaypoints: DeliveryCoordinate[];
  courierName: string;
  estimatedArrival: string;
  isDelayed: boolean;
  delayReason?: string;
  recipientConfirmed: boolean;
  recipientConfirmedAt?: string;
  recipientFeedback?: string;
  mode: 'DEMO_MODE' | 'LIVE_CARRIER';
  history: DeliveryHistoryEntry[];
  updatedAt: string;
}

export interface PublicDeliveryView {
  id: string;
  trackingId: string;
  exchangeId: string;
  role: 'RECIPIENT' | 'GIVER' | 'ORGANIZER';
  recipientName: string;
  status: DeliveryStatus;
  progressPercent: number;
  pickup: DeliveryCoordinate;
  destination: DeliveryCoordinate;
  currentLocation: DeliveryCoordinate;
  routeWaypoints: DeliveryCoordinate[];
  courierName: string;
  estimatedArrival: string;
  isDelayed: boolean;
  delayReason?: string;
  recipientConfirmed: boolean;
  recipientConfirmedAt?: string;
  recipientFeedback?: string;
  mode: 'DEMO_MODE' | 'LIVE_CARRIER';
  history: DeliveryHistoryEntry[];
  updatedAt: string;
}

export interface MyDeliveriesResponse {
  exchangeId: string;
  exchangeName: string;
  drawCompleted: boolean;
  incoming: PublicDeliveryView | null;
  outgoing: PublicDeliveryView | null;
}

export interface OrganizerDeliveriesResponse {
  exchangeId: string;
  exchangeName: string;
  totalDeliveries: number;
  deliveredCount: number;
  delayedCount: number;
  confirmedCount: number;
  deliveries: PublicDeliveryView[];
}
