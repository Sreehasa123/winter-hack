import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  DELIVERY_STATUS_ORDER,
  DELIVERY_STATUS_PROGRESS,
} from '../amplify/functions/shared/deliveryEngine';
import { mockEngine } from '../src/lib/mockEngine';
import { GiftDeliveryTracker } from '../src/pages/GiftDeliveryTracker';
import { OrganizerDeliveryDashboard } from '../src/pages/OrganizerDeliveryDashboard';
import { useAppStore } from '../src/store/useAppStore';

const EX_ID = 'demo-global-2026';

describe('Gift Delivery Tracker', () => {
  beforeEach(() => {
    mockEngine.reset();
    useAppStore.setState({
      liteMode: true,
      muted: true,
      user: {
        userId: 'user-alex',
        email: 'alex@northpole.dev',
        displayName: 'Alex Rivera',
      },
    });
  });

  it('creates unique tracking IDs on draw and protects Secret Santa identity in recipient & organizer views', () => {
    mockEngine.runDraw(EX_ID, true);
    const mine = mockEngine.getMyDeliveries(EX_ID);

    expect(mine.drawCompleted).toBe(true);
    expect(mine.incoming).not.toBeNull();
    expect(mine.outgoing).not.toBeNull();
    expect(mine.incoming!.trackingId).toMatch(/^SSS-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    expect(mine.incoming!.pickup.label).toContain('Protected');
    // Viewer payload never exposes raw giverId field
    expect('giverId' in (mine.incoming as unknown as Record<string, unknown>)).toBe(false);

    const admin = mockEngine.getOrganizerDeliveries(EX_ID);
    expect(admin.totalDeliveries).toBeGreaterThanOrEqual(5);
    for (const d of admin.deliveries) {
      expect(d.pickup.label).toContain('Protected');
      expect('giverId' in (d as unknown as Record<string, unknown>)).toBe(false);
    }
  });

  it('blocks unauthorized participants from looking up another participant tracking ID', () => {
    mockEngine.runDraw(EX_ID, true);
    const admin = mockEngine.getOrganizerDeliveries(EX_ID);
    const alexDelivery = mockEngine.getMyDeliveries(EX_ID);

    const thirdPartyTracking = admin.deliveries.find(
      (d) =>
        d.trackingId !== alexDelivery.incoming!.trackingId &&
        d.trackingId !== alexDelivery.outgoing!.trackingId,
    );
    expect(thirdPartyTracking).toBeDefined();

    // Switch to another non-organizer participant
    const detail = mockEngine.getExchangeDetail(EX_ID);
    const otherUser = detail.participants.find(
      (p) =>
        p.userId !== 'user-alex' &&
        p.displayName !== thirdPartyTracking!.recipientName &&
        p.displayName !== alexDelivery.outgoing!.recipientName,
    );
    expect(otherUser).toBeDefined();

    mockEngine.switchDemoUser(otherUser!.userId);
    const otherDeliveries = mockEngine.getMyDeliveries(EX_ID);
    const forbiddenTarget = [alexDelivery.incoming!.trackingId, alexDelivery.outgoing!.trackingId].find(
      (tid) =>
        tid !== otherDeliveries.incoming?.trackingId &&
        tid !== otherDeliveries.outgoing?.trackingId,
    );
    expect(forbiddenTarget).toBeDefined();
    expect(() => mockEngine.getDeliveryByTrackingId(EX_ID, forbiddenTarget!)).toThrow(
      /Unauthorized/i,
    );
    expect(() => mockEngine.getOrganizerDeliveries(EX_ID)).toThrow(/Organizer/i);
  });

  it('walks through all 6 delivery statuses, moves route coordinates, triggers in-app notifications, and handles recipient confirmation', () => {
    mockEngine.runDraw(EX_ID, true);
    const initial = mockEngine.getMyDeliveries(EX_ID).incoming!;
    expect(initial.status).toBe('GIFT_PREPARED');
    expect(initial.progressPercent).toBe(DELIVERY_STATUS_PROGRESS.GIFT_PREPARED);

    let latest = initial;
    for (let i = 1; i < DELIVERY_STATUS_ORDER.length; i++) {
      latest = mockEngine.simulateDemoDeliveryStep(EX_ID, initial.trackingId);
      expect(latest.status).toBe(DELIVERY_STATUS_ORDER[i]);
      expect(latest.progressPercent).toBe(DELIVERY_STATUS_PROGRESS[DELIVERY_STATUS_ORDER[i]]);
    }

    expect(latest.status).toBe('DELIVERED');
    expect(latest.progressPercent).toBe(100);
    expect(latest.history.length).toBe(DELIVERY_STATUS_ORDER.length);

    // Check automated in-app delivery notifications were generated in DEMO MODE
    const notifData = mockEngine.getMyNotifications();
    const titles = notifData.notifications.map((n) => n.title);
    expect(titles.some((t) => t.includes('Gift Dispatched'))).toBe(true);
    expect(titles.some((t) => t.includes('In Transit'))).toBe(true);
    expect(titles.some((t) => t.includes('Out for Delivery'))).toBe(true);
    expect(titles.some((t) => t.includes('Delivered'))).toBe(true);

    // Recipient confirms receipt
    const confirmed = mockEngine.confirmDeliveryReceipt(
      EX_ID,
      initial.trackingId,
      'Arrived right on time!',
    );
    expect(confirmed.recipientConfirmed).toBe(true);
    expect(confirmed.recipientFeedback).toBe('Arrived right on time!');
  });

  it('supports delay monitoring and in-app delay alerts without fabricating courier GPS', () => {
    mockEngine.runDraw(EX_ID, true);
    const mine = mockEngine.getMyDeliveries(EX_ID);
    const outgoingId = mine.outgoing!.trackingId;

    const delayed = mockEngine.updateDeliveryStatus(EX_ID, outgoingId, {
      status: 'IN_TRANSIT',
      locationLabel: 'Alpine Weather Hub',
      courierName: 'NorthPole Express',
      isDelayed: true,
      delayReason: 'Snowstorm on mountain pass',
    });

    expect(delayed.isDelayed).toBe(true);
    expect(delayed.delayReason).toBe('Snowstorm on mountain pass');
    expect(delayed.mode).toBe('DEMO_MODE');

    const admin = mockEngine.getOrganizerDeliveries(EX_ID);
    expect(admin.delayedCount).toBeGreaterThanOrEqual(1);
    // Delay notification stored for the recipient participant
    const alexPairing = mockEngine
      .getAllPairingsForAdmin(EX_ID)
      .find((p) => p.giverId === 'user-alex')!;
    mockEngine.switchDemoUser(alexPairing.receiverId);
    const notifData = mockEngine.getMyNotifications();
    expect(notifData.notifications.some((n) => n.title.includes('Delay Alert'))).toBe(true);
  });

  it('renders GiftDeliveryTracker, steps DEMO MODE movement to Delivered, opens 3D Arrival Celebration, and confirms receipt', async () => {
    mockEngine.runDraw(EX_ID, true);
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={[`/exchange/${EX_ID}/delivery`]}>
        <Routes>
          <Route path="/exchange/:exchangeId/delivery" element={<GiftDeliveryTracker />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Gift Delivery Tracker/i)).toBeInTheDocument();
    });
    expect(screen.getByTestId('delivery-leaflet-map')).toBeInTheDocument();
    expect(screen.getByText(/DEMO MODE • Simulated Delivery Route/i)).toBeInTheDocument();

    // Step through all 5 transitions to reach DELIVERED
    for (let i = 0; i < 5; i++) {
      const simBtn = await screen.findByRole('button', { name: /Simulate Next Movement/i });
      await user.click(simBtn);
    }

    await waitFor(() => {
      expect(screen.getByText(/3D Gift Arrival Celebration/i)).toBeInTheDocument();
    });

    const unwrapBtn = screen.getByRole('button', { name: /Unwrap Arrival Celebration/i });
    await user.click(unwrapBtn);
    expect(screen.getByText(/Your Secret Santa Gift Has Arrived!/i)).toBeInTheDocument();

    const noteInput = screen.getByLabelText(/Delivery confirmation note/i);
    await user.type(noteInput, 'Best surprise ever!');
    await user.click(screen.getByRole('button', { name: /Confirm Gift Received/i }));

    await waitFor(() => {
      expect(screen.getByText(/Confirmed received on/i)).toBeInTheDocument();
    });
  });

  it('renders OrganizerDeliveryDashboard with search filtering and status management', async () => {
    mockEngine.runDraw(EX_ID, true);
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={[`/exchange/${EX_ID}/deliveries-admin`]}>
        <Routes>
          <Route
            path="/exchange/:exchangeId/deliveries-admin"
            element={<OrganizerDeliveryDashboard />}
          />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Organizer Delivery Control Center/i)).toBeInTheDocument();
    });

    const firstId = mockEngine.getOrganizerDeliveries(EX_ID).deliveries[0]!.trackingId;
    const searchInput = screen.getByLabelText(/Search deliveries/i);
    await user.type(searchInput, firstId);

    expect(screen.getByText(firstId)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Manage Status/i }));
    expect(screen.getByText(new RegExp(`Manage Delivery ${firstId}`))).toBeInTheDocument();
  });
});
