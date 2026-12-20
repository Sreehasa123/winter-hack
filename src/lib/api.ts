import { fetchAuthSession } from 'aws-amplify/auth';
import { DELIVERY_STATUS_LABELS } from '../../amplify/functions/shared/deliveryEngine';
import type {
  DeliveryStatus,
  ExchangeRecord,
  ForbiddenPairInput,
  GiftQuestionRecord,
  InAppNotification,
  InAppNotificationCategory,
  LetterSignaturePolicy,
  MemoryAlbumStory,
  MemoryReactionType,
  MemoryRecord,
  MemorySuggestionBundle,
  MemoryWallComment,
  MemoryWallPost,
  MemoryWallResponse,
  MyDeliveriesResponse,
  MysteryAdminStats,
  MysteryParticipantState,
  MysteryScheduleConfig,
  OrganizerDeliveriesResponse,
  PublicDeliveryView,
  RecipientMemoryGiftSummary,
  SignatureMode,
  WishlistItem,
} from '../../amplify/functions/shared/types';
import { useAppStore } from '../store/useAppStore';
import { configureAmplifyClient } from './amplifyClient';
import {
  mockEngine,
  type AdminPairingEntry,
  type ExchangeDetailResponse,
  type IncomingGiftNoteResponse,
  type ListMembersResponse,
  type MemoryInput,
  type MemoryWallPostInput,
  type MyAssignmentResponse,
  type MyLetterResponse,
  type MyMemoriesResponse,
  type MysteryGuessResponse,
  type QaResponse,
  type WishlistPayload,
} from './mockEngine';

async function liveRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { httpApiUrl } = configureAmplifyClient();
  if (!httpApiUrl) {
    throw new Error(
      'Live AWS API URL is not configured. Run `npx ampx sandbox` first or use mock mode.',
    );
  }
  const session = await fetchAuthSession();
  const token = session.tokens?.idToken?.toString();
  if (!token) {
    throw new Error('Authentication session expired. Please sign in again.');
  }

  const res = await fetch(`${httpApiUrl.replace(/\/$/, '')}${path}`, {
    ...init,
    headers: {
      'content-type': 'application/json',
      authorization: token,
      ...(init.headers ?? {}),
    },
  });

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error ?? `Request failed (${res.status})`);
  }
  return data;
}

function isMock(): boolean {
  return !configureAmplifyClient().hasLiveBackend;
}

const LIVE_NOTIFICATIONS_KEY = 'secret_santa_live_notifications_v1';

function readLiveNotifications(): InAppNotification[] {
  try {
    const raw = localStorage.getItem(LIVE_NOTIFICATIONS_KEY);
    return raw ? (JSON.parse(raw) as InAppNotification[]) : [];
  } catch {
    return [];
  }
}

function writeLiveNotifications(list: InAppNotification[]): void {
  try {
    localStorage.setItem(LIVE_NOTIFICATIONS_KEY, JSON.stringify(list.slice(0, 100)));
  } catch {
    // Ignore storage errors
  }
  useAppStore.getState().bumpNotifications();
}

function appendLiveNotification(params: {
  exchangeId?: string;
  category: InAppNotificationCategory;
  title: string;
  message: string;
  linkPath?: string;
}): void {
  const userId = useAppStore.getState().user?.userId;
  if (!userId) return;
  const list = readLiveNotifications();
  list.unshift({
    id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    userId,
    exchangeId: params.exchangeId,
    category: params.category,
    title: params.title,
    message: params.message,
    linkPath: params.linkPath,
    read: false,
    createdAt: new Date().toISOString(),
  });
  writeLiveNotifications(list);
}

export const api = {
  isMockMode: isMock,

  async listExchanges(): Promise<ExchangeRecord[]> {
    if (isMock()) return mockEngine.listExchanges();
    const res = await liveRequest<{ exchanges: ExchangeRecord[] }>('/exchanges');
    return res.exchanges;
  },

  async getExchangeDetail(exchangeId: string): Promise<ExchangeDetailResponse> {
    if (isMock()) return mockEngine.getExchangeDetail(exchangeId);
    return liveRequest<ExchangeDetailResponse>(`/exchanges/${encodeURIComponent(exchangeId)}`);
  },

  async listMembers(exchangeId: string): Promise<ListMembersResponse> {
    if (isMock()) return mockEngine.listMembers(exchangeId);
    return liveRequest<ListMembersResponse>(`/exchanges/${encodeURIComponent(exchangeId)}/members`);
  },

  async transferOrganizer(exchangeId: string, newOrganizerId: string): Promise<void> {
    if (isMock()) {
      mockEngine.transferOrganizer(exchangeId, newOrganizerId);
      return;
    }
    await liveRequest(`/exchanges/${encodeURIComponent(exchangeId)}/transfer-organizer`, {
      method: 'POST',
      body: JSON.stringify({ newOrganizerId }),
    });
  },

  async createExchange(input: {
    name: string;
    budgetAmount: number;
    currency: string;
    exchangeDate: string;
    displayName: string;
    city: string;
    singleCycleMode?: boolean;
    letterSignaturePolicy?: LetterSignaturePolicy;
    revealOpenAt?: string;
  }): Promise<ExchangeRecord> {
    if (isMock()) return mockEngine.createExchange(input);
    const res = await liveRequest<{ exchange: ExchangeRecord }>('/exchanges', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    return res.exchange;
  },

  async joinExchange(input: {
    inviteCode: string;
    displayName: string;
    city: string;
  }): Promise<ExchangeRecord> {
    if (isMock()) {
      const ex = mockEngine.joinExchange(input);
      useAppStore.getState().bumpNotifications();
      return ex;
    }
    const res = await liveRequest<{ exchange: ExchangeRecord }>('/exchanges/join', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    appendLiveNotification({
      exchangeId: res.exchange.id,
      category: 'EXCHANGE_EVENT',
      title: `Joined ${res.exchange.name}`,
      message: 'Welcome to the Secret Santa exchange!',
      linkPath: `/exchange/${res.exchange.id}/wishlist`,
    });
    return res.exchange;
  },

  async updateForbiddenPairs(exchangeId: string, pairs: ForbiddenPairInput[]): Promise<void> {
    if (isMock()) {
      const res = mockEngine.updateForbiddenPairs(exchangeId, pairs);
      if (!res.feasible && res.reason) {
        throw new Error(res.reason);
      }
      return;
    }
    await liveRequest(`/exchanges/${encodeURIComponent(exchangeId)}/forbidden-pairs`, {
      method: 'PUT',
      body: JSON.stringify({ pairs }),
    });
  },

  async rotateInviteCode(exchangeId: string): Promise<string> {
    if (isMock()) return mockEngine.rotateInviteCode(exchangeId);
    const res = await liveRequest<{ inviteCode: string }>(
      `/exchanges/${encodeURIComponent(exchangeId)}/rotate-invite`,
      { method: 'POST' },
    );
    return res.inviteCode;
  },

  async runDraw(
    exchangeId: string,
    singleCycleMode?: boolean,
  ): Promise<{ drawVersion: number; participantCount: number }> {
    if (isMock()) {
      const res = mockEngine.runDraw(exchangeId, singleCycleMode);
      useAppStore.getState().bumpNotifications();
      return res;
    }
    const res = await liveRequest<{ drawVersion: number; participantCount: number }>(
      `/exchanges/${encodeURIComponent(exchangeId)}/draw`,
      {
        method: 'POST',
        body: JSON.stringify({ singleCycleMode }),
      },
    );
    appendLiveNotification({
      exchangeId,
      category: 'GIFT_STATUS',
      title: 'Secret Santa Match Ready!',
      message: 'The draw completed cleanly. View your private match and delivery tracker.',
      linkPath: `/exchange/${exchangeId}/draw`,
    });
    return res;
  },

  async getMyAssignment(exchangeId: string): Promise<MyAssignmentResponse> {
    if (isMock()) return mockEngine.getMyAssignment(exchangeId);
    return liveRequest<MyAssignmentResponse>(
      `/exchanges/${encodeURIComponent(exchangeId)}/assignment`,
    );
  },

  async getAdminPairings(exchangeId: string): Promise<AdminPairingEntry[]> {
    if (isMock()) return mockEngine.getAllPairingsForAdmin(exchangeId);
    return [];
  },

  async handleDropout(
    exchangeId: string,
    droppedUserId: string,
  ): Promise<{ affectedCount: number; drawVersion: number }> {
    if (isMock()) {
      const res = mockEngine.handleDropout(exchangeId, droppedUserId);
      useAppStore.getState().bumpNotifications();
      return res;
    }
    const res = await liveRequest<{ affectedCount: number; drawVersion: number }>(
      `/exchanges/${encodeURIComponent(exchangeId)}/dropout`,
      {
        method: 'POST',
        body: JSON.stringify({ droppedUserId }),
      },
    );
    appendLiveNotification({
      exchangeId,
      category: 'GIFT_STATUS',
      title: 'Exchange Draw Repaired',
      message: `${res.affectedCount} assignment(s) refreshed safely after dropout.`,
      linkPath: `/exchange/${exchangeId}/admin`,
    });
    return res;
  },

  async getMyWishlist(exchangeId: string): Promise<WishlistPayload> {
    if (isMock()) return mockEngine.getMyWishlist(exchangeId);
    return liveRequest<WishlistPayload>(`/exchanges/${encodeURIComponent(exchangeId)}/wishlist`);
  },

  async saveMyWishlist(
    exchangeId: string,
    items: WishlistItem[],
    sizesAndAllergies: string,
  ): Promise<void> {
    if (isMock()) {
      mockEngine.saveMyWishlist(exchangeId, items, sizesAndAllergies);
      return;
    }
    await liveRequest(`/exchanges/${encodeURIComponent(exchangeId)}/wishlist`, {
      method: 'PUT',
      body: JSON.stringify({ items, sizesAndAllergies }),
    });
  },

  async getRecipientWishlist(exchangeId: string): Promise<WishlistPayload> {
    if (isMock()) return mockEngine.getRecipientWishlist(exchangeId);
    return liveRequest<WishlistPayload>(
      `/exchanges/${encodeURIComponent(exchangeId)}/recipient-wishlist`,
    );
  },

  async saveBoughtChecklist(exchangeId: string, boughtItemIds: string[]): Promise<string[]> {
    if (isMock()) return mockEngine.saveBoughtChecklist(exchangeId, boughtItemIds);
    const res = await liveRequest<{ boughtItemIds: string[] }>(
      `/exchanges/${encodeURIComponent(exchangeId)}/recipient-wishlist/bought`,
      { method: 'PUT', body: JSON.stringify({ boughtItemIds }) },
    );
    return res.boughtItemIds;
  },

  async getMyLetter(exchangeId: string): Promise<MyLetterResponse> {
    if (isMock()) return mockEngine.getMyLetter(exchangeId);
    return liveRequest<MyLetterResponse>(`/exchanges/${encodeURIComponent(exchangeId)}/my-letter`);
  },

  async saveMyLetter(
    exchangeId: string,
    input: {
      body: string;
      signatureMode: SignatureMode;
      giftDescription?: string;
      status?: 'DRAFT' | 'READY';
    },
  ): Promise<{ saved: boolean; letterWritten: boolean; signatureMode: SignatureMode }> {
    if (isMock()) return mockEngine.saveMyLetter(exchangeId, input);
    return liveRequest(`/exchanges/${encodeURIComponent(exchangeId)}/my-letter`, {
      method: 'PUT',
      body: JSON.stringify(input),
    });
  },

  async openGifts(
    exchangeId: string,
    revealOpenAt?: string,
  ): Promise<{ status: string; revealOpenAt: string }> {
    if (isMock()) return mockEngine.openGifts(exchangeId, revealOpenAt);
    return liveRequest(`/exchanges/${encodeURIComponent(exchangeId)}/open-gifts`, {
      method: 'POST',
      body: JSON.stringify({ revealOpenAt }),
    });
  },

  async getMyGiftNote(exchangeId: string): Promise<IncomingGiftNoteResponse> {
    if (isMock()) return mockEngine.getMyGiftNote(exchangeId);
    return liveRequest<IncomingGiftNoteResponse>(
      `/exchanges/${encodeURIComponent(exchangeId)}/my-gift-note`,
    );
  },

  async sendThankYou(exchangeId: string, thankYouText: string): Promise<void> {
    if (isMock()) {
      mockEngine.sendThankYou(exchangeId, thankYouText);
      return;
    }
    await liveRequest(`/exchanges/${encodeURIComponent(exchangeId)}/thank-you`, {
      method: 'POST',
      body: JSON.stringify({ thankYouText }),
    });
  },

  async reportMessage(
    exchangeId: string,
    targetType: 'QUESTION' | 'GIFT_NOTE',
    targetId: string,
    reason?: string,
  ): Promise<void> {
    if (isMock()) {
      mockEngine.reportMessage(exchangeId, targetType, targetId, reason);
      return;
    }
    await liveRequest(`/exchanges/${encodeURIComponent(exchangeId)}/report`, {
      method: 'POST',
      body: JSON.stringify({ targetType, targetId, reason }),
    });
  },

  async getQa(exchangeId: string): Promise<QaResponse> {
    if (isMock()) return mockEngine.getQa(exchangeId);
    return liveRequest<QaResponse>(`/exchanges/${encodeURIComponent(exchangeId)}/qa`);
  },

  async askAnonymousQuestion(
    exchangeId: string,
    questionText: string,
  ): Promise<GiftQuestionRecord> {
    if (isMock()) return mockEngine.askAnonymousQuestion(exchangeId, questionText);
    const res = await liveRequest<{ question: GiftQuestionRecord }>(
      `/exchanges/${encodeURIComponent(exchangeId)}/qa`,
      { method: 'POST', body: JSON.stringify({ questionText }) },
    );
    return res.question;
  },

  async answerQuestion(exchangeId: string, questionId: string, answerText: string): Promise<void> {
    if (isMock()) {
      mockEngine.answerQuestion(exchangeId, questionId, answerText);
      return;
    }
    await liveRequest(`/exchanges/${encodeURIComponent(exchangeId)}/qa/answer`, {
      method: 'POST',
      body: JSON.stringify({ questionId, answerText }),
    });
  },

  async sendExchangeReminder(exchangeId: string): Promise<{ notifiedCount: number }> {
    if (isMock()) {
      const res = mockEngine.sendExchangeReminder(exchangeId);
      useAppStore.getState().bumpNotifications();
      return res;
    }
    appendLiveNotification({
      exchangeId,
      category: 'EXCHANGE_EVENT',
      title: 'Exchange Reminder Posted',
      message: 'Remember to keep your wishlist and gift delivery status up to date.',
      linkPath: `/exchange/${exchangeId}/wishlist`,
    });
    return { notifiedCount: 1 };
  },

  async getMysteryState(exchangeId: string): Promise<MysteryParticipantState> {
    if (isMock()) return mockEngine.getMysteryState(exchangeId);
    return liveRequest<MysteryParticipantState>(
      `/exchanges/${encodeURIComponent(exchangeId)}/mystery`,
    );
  },

  async submitMysteryGuess(
    exchangeId: string,
    guessedUserId: string,
  ): Promise<MysteryGuessResponse> {
    if (isMock()) {
      const res = mockEngine.submitMysteryGuess(exchangeId, guessedUserId);
      useAppStore.getState().bumpNotifications();
      return res;
    }
    const res = await liveRequest<MysteryGuessResponse>(
      `/exchanges/${encodeURIComponent(exchangeId)}/mystery/guess`,
      {
        method: 'POST',
        body: JSON.stringify({ guessedUserId }),
      },
    );
    if (!res.guessResult.isCorrect && res.guessResult.newlyUnlockedClueOrder) {
      appendLiveNotification({
        exchangeId,
        category: 'MYSTERY_CLUE',
        title: `Mystery Clue #${res.guessResult.newlyUnlockedClueOrder} Unlocked`,
        message: 'A new anonymous clue is available in Mystery Detective.',
        linkPath: `/exchange/${exchangeId}/mystery`,
      });
    }
    return res;
  },

  async getMysteryAdminStats(exchangeId: string): Promise<MysteryAdminStats> {
    if (isMock()) return mockEngine.getMysteryAdminStats(exchangeId);
    return liveRequest<MysteryAdminStats>(
      `/exchanges/${encodeURIComponent(exchangeId)}/mystery/admin`,
    );
  },

  async updateMysteryConfig(
    exchangeId: string,
    input: Omit<MysteryScheduleConfig, 'maxGuesses' | 'updatedAt'>,
  ): Promise<MysteryScheduleConfig> {
    if (isMock()) {
      const cfg = mockEngine.updateMysteryConfig(exchangeId, input);
      useAppStore.getState().bumpNotifications();
      return cfg;
    }
    const res = await liveRequest<{ config: MysteryScheduleConfig }>(
      `/exchanges/${encodeURIComponent(exchangeId)}/mystery/config`,
      {
        method: 'PUT',
        body: JSON.stringify(input),
      },
    );
    if (res.config.enabled && Date.parse(res.config.revealAt) <= Date.now()) {
      appendLiveNotification({
        exchangeId,
        category: 'MYSTERY_CLUE',
        title: 'Christmas Reveal Unlocked!',
        message: 'The Mystery Detective reveal is now open.',
        linkPath: `/exchange/${exchangeId}/mystery`,
      });
    }
    return res.config;
    return res.config;
  },

  async resetMysteryGame(
    exchangeId: string,
    confirm: boolean,
  ): Promise<{ reset: boolean; clearedCases: number }> {
    if (isMock()) return mockEngine.resetMysteryGame(exchangeId, confirm);
    return liveRequest<{ reset: boolean; clearedCases: number }>(
      `/exchanges/${encodeURIComponent(exchangeId)}/mystery/reset`,
      {
        method: 'POST',
        body: JSON.stringify({ confirm }),
      },
    );
  },

  async listMyMemories(exchangeId: string): Promise<MyMemoriesResponse> {
    if (isMock()) return mockEngine.listMyMemories(exchangeId);
    return liveRequest<MyMemoriesResponse>(`/exchanges/${encodeURIComponent(exchangeId)}/memories`);
  },

  async createMemory(exchangeId: string, input: MemoryInput): Promise<MemoryRecord> {
    if (isMock()) return mockEngine.createMemory(exchangeId, input);
    const res = await liveRequest<{ memory: MemoryRecord }>(
      `/exchanges/${encodeURIComponent(exchangeId)}/memories`,
      { method: 'POST', body: JSON.stringify(input) },
    );
    return res.memory;
  },

  async updateMemory(
    exchangeId: string,
    memoryId: string,
    input: MemoryInput,
  ): Promise<MemoryRecord> {
    if (isMock()) return mockEngine.updateMemory(exchangeId, memoryId, input);
    const res = await liveRequest<{ memory: MemoryRecord }>(
      `/exchanges/${encodeURIComponent(exchangeId)}/memories/${encodeURIComponent(memoryId)}`,
      { method: 'PUT', body: JSON.stringify(input) },
    );
    return res.memory;
  },

  async deleteMemory(exchangeId: string, memoryId: string): Promise<void> {
    if (isMock()) {
      mockEngine.deleteMemory(exchangeId, memoryId);
      return;
    }
    await liveRequest(
      `/exchanges/${encodeURIComponent(exchangeId)}/memories/${encodeURIComponent(memoryId)}`,
      { method: 'DELETE' },
    );
  },

  async generateMemoryGiftSuggestions(exchangeId: string): Promise<MemorySuggestionBundle> {
    if (isMock()) return mockEngine.generateMemoryGiftSuggestions(exchangeId);
    const res = await liveRequest<{ bundle: MemorySuggestionBundle }>(
      `/exchanges/${encodeURIComponent(exchangeId)}/memories/generate`,
      { method: 'POST' },
    );
    return res.bundle;
  },

  async setMemorySuggestionsApproval(
    exchangeId: string,
    approvedForSanta: boolean,
  ): Promise<MemorySuggestionBundle> {
    if (isMock()) return mockEngine.setMemorySuggestionsApproval(exchangeId, approvedForSanta);
    const res = await liveRequest<{ bundle: MemorySuggestionBundle }>(
      `/exchanges/${encodeURIComponent(exchangeId)}/memories/share-approval`,
      { method: 'PUT', body: JSON.stringify({ approvedForSanta }) },
    );
    return res.bundle;
  },

  async getRecipientMemoryGiftSummary(
    exchangeId: string,
  ): Promise<RecipientMemoryGiftSummary> {
    if (isMock()) return mockEngine.getRecipientMemoryGiftSummary(exchangeId);
    return liveRequest<RecipientMemoryGiftSummary>(
      `/exchanges/${encodeURIComponent(exchangeId)}/recipient-memory-gifts`,
    );
  },

  async getMemoryWall(exchangeId: string): Promise<MemoryWallResponse> {
    if (isMock()) return mockEngine.getMemoryWall(exchangeId);
    return liveRequest<MemoryWallResponse>(
      `/exchanges/${encodeURIComponent(exchangeId)}/memory-wall`,
    );
  },

  async createMemoryWallPost(
    exchangeId: string,
    input: MemoryWallPostInput,
  ): Promise<MemoryWallPost> {
    if (isMock()) {
      const post = mockEngine.createMemoryWallPost(exchangeId, input);
      useAppStore.getState().bumpNotifications();
      return post;
    }
    const res = await liveRequest<{ post: MemoryWallPost }>(
      `/exchanges/${encodeURIComponent(exchangeId)}/memory-wall`,
      { method: 'POST', body: JSON.stringify(input) },
    );
    appendLiveNotification({
      exchangeId,
      category: 'MEMORY_WALL',
      title: 'Memory Wall Updated',
      message: `Added "${res.post.title}" to the Christmas Memory Wall.`,
      linkPath: `/exchange/${exchangeId}/memory-wall`,
    });
    return res.post;
  },

  async updateMemoryWallPost(
    exchangeId: string,
    postId: string,
    input: MemoryWallPostInput,
  ): Promise<MemoryWallPost> {
    if (isMock()) return mockEngine.updateMemoryWallPost(exchangeId, postId, input);
    const res = await liveRequest<{ post: MemoryWallPost }>(
      `/exchanges/${encodeURIComponent(exchangeId)}/memory-wall/${encodeURIComponent(postId)}`,
      { method: 'PUT', body: JSON.stringify(input) },
    );
    return res.post;
  },

  async deleteMemoryWallPost(exchangeId: string, postId: string): Promise<void> {
    if (isMock()) {
      mockEngine.deleteMemoryWallPost(exchangeId, postId);
      return;
    }
    await liveRequest(
      `/exchanges/${encodeURIComponent(exchangeId)}/memory-wall/${encodeURIComponent(postId)}`,
      { method: 'DELETE' },
    );
  },

  async toggleMemoryWallReaction(
    exchangeId: string,
    postId: string,
    reaction: MemoryReactionType,
  ): Promise<MemoryWallPost> {
    if (isMock()) return mockEngine.toggleMemoryWallReaction(exchangeId, postId, reaction);
    const res = await liveRequest<{ post: MemoryWallPost }>(
      `/exchanges/${encodeURIComponent(exchangeId)}/memory-wall/${encodeURIComponent(postId)}/react`,
      { method: 'POST', body: JSON.stringify({ reaction }) },
    );
    return res.post;
  },

  async addMemoryWallComment(
    exchangeId: string,
    postId: string,
    text: string,
  ): Promise<MemoryWallComment> {
    if (isMock()) return mockEngine.addMemoryWallComment(exchangeId, postId, text);
    const res = await liveRequest<{ comment: MemoryWallComment }>(
      `/exchanges/${encodeURIComponent(exchangeId)}/memory-wall/${encodeURIComponent(postId)}/comment`,
      { method: 'POST', body: JSON.stringify({ text }) },
    );
    return res.comment;
  },

  async moderateMemoryWallPost(
    exchangeId: string,
    postId: string,
    action: 'HIDE_FOR_ME' | 'REPORT' | 'MODERATE_HIDE' | 'MODERATE_RESTORE',
    reason?: string,
  ): Promise<void> {
    if (isMock()) {
      mockEngine.moderateMemoryWallPost(exchangeId, postId, action, reason);
      return;
    }
    await liveRequest(
      `/exchanges/${encodeURIComponent(exchangeId)}/memory-wall/${encodeURIComponent(postId)}/moderate`,
      { method: 'POST', body: JSON.stringify({ action, reason }) },
    );
  },

  async generateMemoryAlbumStory(exchangeId: string): Promise<MemoryAlbumStory> {
    if (isMock()) {
      const story = mockEngine.generateMemoryAlbumStory(exchangeId);
      useAppStore.getState().bumpNotifications();
      return story;
    }
    const res = await liveRequest<{ story: MemoryAlbumStory }>(
      `/exchanges/${encodeURIComponent(exchangeId)}/memory-wall/album`,
      { method: 'POST' },
    );
    return res.story;
  },

  async getMyNotifications(): Promise<{ notifications: InAppNotification[]; unreadCount: number }> {
    if (isMock()) return mockEngine.getMyNotifications();
    const uid = useAppStore.getState().user?.userId;
    if (!uid) return { notifications: [], unreadCount: 0 };
    const list = readLiveNotifications()
      .filter((n) => n.userId === uid)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    return { notifications: list, unreadCount: list.filter((n) => !n.read).length };
  },

  async markNotificationRead(id: string): Promise<void> {
    if (isMock()) {
      mockEngine.markNotificationRead(id);
      useAppStore.getState().bumpNotifications();
      return;
    }
    const uid = useAppStore.getState().user?.userId;
    if (!uid) return;
    const list = readLiveNotifications().map((n) =>
      n.id === id && n.userId === uid ? { ...n, read: true } : n,
    );
    writeLiveNotifications(list);
  },

  async markAllNotificationsRead(): Promise<void> {
    if (isMock()) {
      mockEngine.markAllNotificationsRead();
      useAppStore.getState().bumpNotifications();
      return;
    }
    const uid = useAppStore.getState().user?.userId;
    if (!uid) return;
    const list = readLiveNotifications().map((n) =>
      n.userId === uid ? { ...n, read: true } : n,
    );
    writeLiveNotifications(list);
  },

  async clearNotifications(): Promise<void> {
    if (isMock()) {
      mockEngine.clearNotifications();
      useAppStore.getState().bumpNotifications();
      return;
    }
    const uid = useAppStore.getState().user?.userId;
    if (!uid) return;
    writeLiveNotifications(readLiveNotifications().filter((n) => n.userId !== uid));
  },

  async getMyDeliveries(exchangeId: string): Promise<MyDeliveriesResponse> {
    if (isMock()) return mockEngine.getMyDeliveries(exchangeId);
    return liveRequest<MyDeliveriesResponse>(
      `/exchanges/${encodeURIComponent(exchangeId)}/deliveries/me`,
    );
  },

  async getDeliveryByTrackingId(exchangeId: string, trackingId: string): Promise<PublicDeliveryView> {
    if (isMock()) return mockEngine.getDeliveryByTrackingId(exchangeId, trackingId);
    const res = await liveRequest<{ delivery: PublicDeliveryView }>(
      `/exchanges/${encodeURIComponent(exchangeId)}/deliveries/track/${encodeURIComponent(trackingId)}`,
    );
    return res.delivery;
  },

  async updateDeliveryStatus(
    exchangeId: string,
    trackingId: string,
    input: {
      status: DeliveryStatus;
      locationLabel?: string;
      note?: string;
      courierName?: string;
      isDelayed?: boolean;
      delayReason?: string;
      estimatedArrival?: string;
    },
  ): Promise<PublicDeliveryView> {
    if (isMock()) {
      const updated = mockEngine.updateDeliveryStatus(exchangeId, trackingId, input);
      useAppStore.getState().bumpNotifications();
      return updated;
    }
    const res = await liveRequest<{ delivery: PublicDeliveryView }>(
      `/exchanges/${encodeURIComponent(exchangeId)}/deliveries/${encodeURIComponent(trackingId)}/status`,
      { method: 'PUT', body: JSON.stringify(input) },
    );
    appendLiveNotification({
      exchangeId,
      category: 'DELIVERY_UPDATE',
      title: `Delivery Update: ${DELIVERY_STATUS_LABELS[res.delivery.status]}`,
      message: `${res.delivery.trackingId} is now ${DELIVERY_STATUS_LABELS[res.delivery.status]}.`,
      linkPath: `/exchange/${exchangeId}/delivery`,
    });
    return res.delivery;
  },

  async simulateDemoDeliveryStep(exchangeId: string, trackingId: string): Promise<PublicDeliveryView> {
    if (isMock()) {
      const updated = mockEngine.simulateDemoDeliveryStep(exchangeId, trackingId);
      useAppStore.getState().bumpNotifications();
      return updated;
    }
    throw new Error('Demo movement simulation is available in DEMO MODE only');
  },

  async confirmDeliveryReceipt(
    exchangeId: string,
    trackingId: string,
    feedback?: string,
  ): Promise<PublicDeliveryView> {
    if (isMock()) {
      const res = mockEngine.confirmDeliveryReceipt(exchangeId, trackingId, feedback);
      useAppStore.getState().bumpNotifications();
      return res;
    }
    const res = await liveRequest<{ delivery: PublicDeliveryView }>(
      `/exchanges/${encodeURIComponent(exchangeId)}/deliveries/${encodeURIComponent(trackingId)}/confirm`,
      { method: 'POST', body: JSON.stringify({ feedback }) },
    );
    return res.delivery;
  },

  async getOrganizerDeliveries(exchangeId: string): Promise<OrganizerDeliveriesResponse> {
    if (isMock()) return mockEngine.getOrganizerDeliveries(exchangeId);
    return liveRequest<OrganizerDeliveriesResponse>(
      `/exchanges/${encodeURIComponent(exchangeId)}/deliveries/admin`,
    );
  },
};
