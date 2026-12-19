import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AnonymousQaPanel } from '../src/components/forms/AnonymousQaPanel';
import { CreateExchangeWizard } from '../src/components/forms/CreateExchangeWizard';
import { WishlistEditor } from '../src/components/forms/WishlistEditor';

describe('Key UI Forms', () => {
  it('CreateExchangeWizard walks through steps and validates inputs', async () => {
    const user = userEvent.setup();
    render(<CreateExchangeWizard />);

    await user.type(screen.getByLabelText('Exchange Name'), 'North Pole Friends');
    await user.type(screen.getByLabelText('Your Display Name'), 'Alex');
    await user.type(screen.getByLabelText('Your City'), 'Seattle');
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    expect(screen.getByLabelText('Gift Budget')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    expect(screen.getByText(/Draw feasibility: Valid draw guaranteed/i)).toBeInTheDocument();
  });

  it('WishlistEditor adds items, shows privacy badge, and saves', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<WishlistEditor initialItems={[]} initialSizesAndAllergies="" onSave={onSave} />);

    expect(screen.getByText(/Private until draw/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Gift Idea/i), 'Artisan Matcha Set');
    await user.click(screen.getByRole('button', { name: /Add Wish/i }));

    expect(screen.getByText('Artisan Matcha Set')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Save Private Wishlist/i }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
  });

  it('AnonymousQaPanel submits anonymous questions and replies', async () => {
    const user = userEvent.setup();
    const onAsk = vi.fn().mockResolvedValue(undefined);
    const onAnswer = vi.fn().mockResolvedValue(undefined);

    render(
      <AnonymousQaPanel
        drawCompleted
        forMyGiftee={[]}
        askedToMe={[
          {
            id: 'q1',
            exchangeId: 'ex1',
            recipientId: 'u1',
            questionText: 'Do you like dark chocolate?',
            createdAt: new Date().toISOString(),
          },
        ]}
        onAskQuestion={onAsk}
        onAnswerQuestion={onAnswer}
      />,
    );

    await user.type(screen.getByLabelText('Ask an anonymous question'), 'What mug color?');
    await user.click(screen.getByRole('button', { name: /Ask/i }));
    await waitFor(() => expect(onAsk).toHaveBeenCalledWith('What mug color?'));

    await user.type(screen.getByLabelText('Reply to Secret Santa'), 'Yes, 70% cocoa!');
    await user.click(screen.getByRole('button', { name: /Reply/i }));
    await waitFor(() => expect(onAnswer).toHaveBeenCalledWith('q1', 'Yes, 70% cocoa!'));
  });
});
