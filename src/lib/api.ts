import { fetchAuthSession } from 'aws-amplify/auth';
import type {
  ExchangeRecord,
  ForbiddenPairInput,
  GiftQuestionRecord,
  LetterSignaturePolicy,
  SignatureMode,
  WishlistItem,
} from '../../amplify/functions/shared/types';
import { configureAmplifyClient } from './amplifyClient';
import {
  mockEngine,
  type ExchangeDetailResponse,
  type IncomingGiftNoteResponse,
  type ListMembersResponse,
  type MyAssignmentResponse,
  type MyLetterResponse,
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
    if (isMock()) return mockEngine.joinExchange(input);
    const res = await liveRequest<{ exchange: ExchangeRecord }>('/exchanges/join', {
      method: 'POST',
      body: JSON.stringify(input),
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
    if (isMock()) return mockEngine.runDraw(exchangeId, singleCycleMode);
    return liveRequest(`/exchanges/${encodeURIComponent(exchangeId)}/draw`, {
      method: 'POST',
      body: JSON.stringify({ singleCycleMode }),
    });
  },

  async getMyAssignment(exchangeId: string): Promise<MyAssignmentResponse> {
    if (isMock()) return mockEngine.getMyAssignment(exchangeId);
    return liveRequest<MyAssignmentResponse>(
      `/exchanges/${encodeURIComponent(exchangeId)}/assignment`,
    );
  },

  async handleDropout(
    exchangeId: string,
    droppedUserId: string,
  ): Promise<{ affectedCount: number; drawVersion: number }> {
    if (isMock()) return mockEngine.handleDropout(exchangeId, droppedUserId);
    return liveRequest(`/exchanges/${encodeURIComponent(exchangeId)}/dropout`, {
      method: 'POST',
      body: JSON.stringify({ droppedUserId }),
    });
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

  async resendInvites(exchangeId: string): Promise<{ sent: number; fallbackLogged: number }> {
    if (isMock()) return mockEngine.resendInvites(exchangeId);
    return liveRequest(`/exchanges/${encodeURIComponent(exchangeId)}/notify`, {
      method: 'POST',
      body: JSON.stringify({ type: 'INVITE_REMINDER' }),
    });
  },
};
