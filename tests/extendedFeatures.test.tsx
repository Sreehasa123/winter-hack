import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { MemberRosterView } from '../amplify/functions/shared/types';
import { GroupMembersPanel } from '../src/components/exchange/GroupMembersPanel';
import { MyGiftRevealPanel } from '../src/components/exchange/MyGiftRevealPanel';
import { SantaLetterEditor } from '../src/components/exchange/SantaLetterEditor';

describe('Extended Features UI Components', () => {
  it('GroupMembersPanel displays privacy notice, updates live count when a member joins', () => {
    const initialMembers: MemberRosterView[] = [
      {
        id: 'ex#u1',
        exchangeId: 'ex',
        userId: 'u1',
        displayName: 'Alex Rivera',
        email: 'alex@example.com',
        city: 'Seattle',
        status: 'ACTIVE',
        wishlistReady: true,
        letterWritten: false,
        ribbonColor: '#B3202A',
        joinedAt: new Date().toISOString(),
      },
    ];

    const { rerender } = render(
      <GroupMembersPanel
        members={initialMembers}
        joinedCount={1}
        isOrganizer
        organizerId="u1"
        exchangeStatus="OPEN"
        inviteCode="SNOW-2026-GIFT"
      />,
    );

    expect(screen.getByText('1 joined')).toBeInTheDocument();
    expect(
      screen.getByText("You can see who's in the group, not who drew whom."),
    ).toBeInTheDocument();

    const updatedMembers: MemberRosterView[] = [
      ...initialMembers,
      {
        id: 'ex#u2',
        exchangeId: 'ex',
        userId: 'u2',
        displayName: 'Priya Nair',
        email: 'priya@example.com',
        city: 'Mumbai',
        status: 'ACTIVE',
        wishlistReady: false,
        letterWritten: false,
        ribbonColor: '#0F5132',
        joinedAt: new Date().toISOString(),
      },
    ];

    rerender(
      <GroupMembersPanel
        members={updatedMembers}
        joinedCount={2}
        isOrganizer
        organizerId="u1"
        exchangeStatus="OPEN"
        inviteCode="SNOW-2026-GIFT"
      />,
    );

    expect(screen.getByText('2 joined')).toBeInTheDocument();
    expect(screen.getByText('Priya Nair')).toBeInTheDocument();
  });

  it('SantaLetterEditor tracks character counter and toggles signature mode', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);

    render(
      <SantaLetterEditor
        recipientName="Priya Nair"
        senderDisplayName="Alex Rivera"
        initialBody=""
        initialDescription=""
        initialSignature="ANONYMOUS"
        signaturePolicy="GIVER_CHOICE"
        locked={false}
        onSave={onSave}
      />,
    );

    expect(screen.getByTestId('letter-char-count')).toHaveTextContent('0 / 600');
    expect(screen.getByTestId('letter-signature-preview')).toHaveTextContent('Your Secret Santa');

    await user.type(screen.getByLabelText('Your Message'), 'Happy Holidays!');
    expect(screen.getByTestId('letter-char-count')).toHaveTextContent('15 / 600');

    await user.click(screen.getByRole('button', { name: 'Reveal my name when opened' }));
    expect(screen.getByTestId('letter-signature-preview')).toHaveTextContent('Alex Rivera');

    await user.click(screen.getByRole('button', { name: /Seal & Save Letter/i }));
    await waitFor(() =>
      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({
          body: 'Happy Holidays!',
          signatureMode: 'REVEAL',
          status: 'READY',
        }),
      ),
    );
  });

  it('MyGiftRevealPanel stays locked before reveal and displays letter after opening', async () => {
    const user = userEvent.setup();
    const onLoadNote = vi.fn().mockResolvedValue(undefined);

    const { rerender } = render(
      <MyGiftRevealPanel
        revealOpen={false}
        exchangeDate="2026-12-25"
        note={null}
        onLoadNote={onLoadNote}
        onSendThankYou={vi.fn()}
        onReportNote={vi.fn()}
      />,
    );

    expect(screen.getByText(/Your Secret Santa has a surprise for you/i)).toBeInTheDocument();

    rerender(
      <MyGiftRevealPanel
        revealOpen
        exchangeDate="2026-12-25"
        note={{
          body: 'Picked with cheer!',
          signatureMode: 'ANONYMOUS',
          signatureLabel: 'Your Secret Santa',
          giftDescription: 'Matcha whisk set',
          openedAt: new Date().toISOString(),
          isDefaultNote: false,
        }}
        onLoadNote={onLoadNote}
        onSendThankYou={vi.fn()}
        onReportNote={vi.fn()}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Open your Secret Santa gift/i }));
    await waitFor(() => expect(screen.getByText('Picked with cheer!')).toBeInTheDocument(), {
      timeout: 2000,
    });
    expect(screen.getByTestId('opened-letter-signature')).toHaveTextContent('Your Secret Santa');
  });
});
