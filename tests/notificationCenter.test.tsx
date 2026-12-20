import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { NotificationCenter } from '../src/components/layout/NotificationCenter';
import { api } from '../src/lib/api';
import { mockEngine } from '../src/lib/mockEngine';
import { useAppStore } from '../src/store/useAppStore';

const EX_ID = 'demo-global-2026';

describe('In-App Notification Center', () => {
  beforeEach(() => {
    mockEngine.reset();
    useAppStore.setState({
      liteMode: true,
      notificationsRevision: 0,
      user: {
        userId: 'user-alex',
        email: 'alex@northpole.dev',
        displayName: 'Alex Rivera',
      },
    });
  });

  it('generates in-app notifications for draw, mystery clues, memory wall, and delivery updates', async () => {
    await api.runDraw(EX_ID, true);
    const mine = await api.getMyDeliveries(EX_ID);
    await api.simulateDemoDeliveryStep(EX_ID, mine.incoming!.trackingId);
    await api.simulateDemoDeliveryStep(EX_ID, mine.incoming!.trackingId);
    await api.createMemoryWallPost(EX_ID, {
      type: 'GIFT_PHOTO',
      title: 'Wrapped Box',
      caption: 'Ready under the tree!',
      eventDate: '2026-12-20',
      timelinePhase: 'CHRISTMAS_CELEBRATION',
      taggedUserIds: [],
      consentConfirmed: true,
      mentionSecretSanta: false,
      includeInAlbum: true,
    });

    const res = await api.getMyNotifications();
    expect(res.unreadCount).toBeGreaterThanOrEqual(4);
    const categories = new Set(res.notifications.map((n) => n.category));
    expect(categories.has('GIFT_STATUS')).toBe(true);
    expect(categories.has('MYSTERY_CLUE')).toBe(true);
    expect(categories.has('DELIVERY_UPDATE')).toBe(true);
    expect(categories.has('MEMORY_WALL')).toBe(true);
  });

  it('renders bell icon, unread count, history, mark as read, and clear notifications', async () => {
    await api.runDraw(EX_ID, true);
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <NotificationCenter />
      </MemoryRouter>,
    );

    const bell = screen.getByRole('button', { name: /In-app notifications/i });
    const badge = await screen.findByTestId('notification-unread-badge');
    expect(Number(badge.textContent)).toBeGreaterThanOrEqual(2);

    await user.click(bell);
    expect(screen.getByRole('dialog', { name: /Notification history/i })).toBeInTheDocument();
    expect(screen.getByText(/Secret Santa Match Ready!/i)).toBeInTheDocument();

    // Mark a single notification as read
    const markSingleBtn = screen.getByRole('button', { name: /Mark "Secret Santa Match Ready!" as read/i });
    await user.click(markSingleBtn);

    await waitFor(() => {
      expect(mockEngine.getMyNotifications().unreadCount).toBe(1);
    });

    // Clear all notifications
    await user.click(screen.getByRole('button', { name: /Clear notifications/i }));
    await waitFor(() => {
      expect(screen.getByText(/You're all caught up!/i)).toBeInTheDocument();
      expect(screen.queryByTestId('notification-unread-badge')).toBeNull();
    });
  });
});
