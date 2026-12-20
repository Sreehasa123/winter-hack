import { create } from 'zustand';
import { getPersistedMute, setAudioMuted } from '../lib/sound';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant?: 'default' | 'success' | 'error';
}

export interface AuthUserSummary {
  userId: string;
  email: string;
  displayName: string;
}

interface AppState {
  user: AuthUserSummary | null;
  authReady: boolean;
  liteMode: boolean;
  snowIntensity: number;
  timeOfDay: 'dusk' | 'day';
  muted: boolean;
  hoveredParticipantId: string | null;
  drawAnimationActive: boolean;
  tourOpen: boolean;
  toasts: ToastItem[];
  notificationsRevision: number;
  setUser: (user: AuthUserSummary | null) => void;
  setAuthReady: (ready: boolean) => void;
  setLiteMode: (enabled: boolean) => void;
  setSnowIntensity: (value: number) => void;
  toggleTimeOfDay: () => void;
  toggleMuted: () => void;
  setHoveredParticipantId: (id: string | null) => void;
  setDrawAnimationActive: (active: boolean) => void;
  setTourOpen: (open: boolean) => void;
  addToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
  bumpNotifications: () => void;
}

function detectInitialLiteMode(): boolean {
  if (typeof window === 'undefined') return false;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const cores = typeof navigator !== 'undefined' ? (navigator.hardwareConcurrency ?? 8) : 8;
  const memory =
    typeof navigator !== 'undefined'
      ? ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8)
      : 8;
  return reduced || cores <= 4 || memory <= 4;
}

export const useAppStore = create<AppState>((set) => ({
  user: null,
  authReady: false,
  liteMode: detectInitialLiteMode(),
  snowIntensity: 0.7,
  timeOfDay: 'dusk',
  muted: getPersistedMute(),
  hoveredParticipantId: null,
  drawAnimationActive: false,
  tourOpen: false,
  toasts: [],
  notificationsRevision: 0,
  setUser: (user) =>
    set((s) => ({ user, authReady: true, notificationsRevision: s.notificationsRevision + 1 })),
  setAuthReady: (authReady) => set({ authReady }),
  setLiteMode: (liteMode) => set({ liteMode }),
  setSnowIntensity: (snowIntensity) => set({ snowIntensity }),
  toggleTimeOfDay: () => set((s) => ({ timeOfDay: s.timeOfDay === 'dusk' ? 'day' : 'dusk' })),
  toggleMuted: () =>
    set((s) => {
      const next = !s.muted;
      setAudioMuted(next);
      return { muted: next };
    }),
  setHoveredParticipantId: (hoveredParticipantId) => set({ hoveredParticipantId }),
  setDrawAnimationActive: (drawAnimationActive) => set({ drawAnimationActive }),
  setTourOpen: (tourOpen) => set({ tourOpen }),
  addToast: (toast) =>
    set((s) => ({
      toasts: [
        ...s.toasts,
        { ...toast, id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}` },
      ],
    })),
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  bumpNotifications: () => set((s) => ({ notificationsRevision: s.notificationsRevision + 1 })),
}));
