import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SmartDrawDemo } from '../src/components/landing/SmartDrawDemo';

describe('SmartDrawDemo', () => {
  it('toggles "can\'t draw each other" constraints and verifies draw without revealing pairings', async () => {
    const user = userEvent.setup();
    const onShuffling = vi.fn();
    render(<SmartDrawDemo onShufflingChange={onShuffling} />);

    // Default seeded pair: Alex <-> Priya
    expect(screen.getByText(/Alex ↔ Priya can't draw each other/i)).toBeInTheDocument();

    // Mark Liam and Maya as off-limits
    await user.click(screen.getByRole('button', { name: 'Liam' }));
    await user.click(screen.getByRole('button', { name: 'Maya' }));

    expect(screen.getByText(/Liam ↔ Maya can't draw each other/i)).toBeInTheDocument();

    // Run cosmetic draw check
    await user.click(screen.getByRole('button', { name: /Try a draw/i }));
    expect(onShuffling).toHaveBeenCalledWith(true);

    await waitFor(
      () => {
        expect(screen.getByText(/✓ Valid draw found/i)).toBeInTheDocument();
      },
      { timeout: 2000 },
    );

    // Ensure no real pairing string like "Alex ->" or "drew" is leaked
    expect(screen.queryByText(/->/)).not.toBeInTheDocument();
  });

  it('detects infeasible constraints when too many pairs are blocked', async () => {
    const user = userEvent.setup();
    render(<SmartDrawDemo />);

    // Block Alex from everyone else (Priya already blocked; block Liam, Maya, Sam)
    await user.click(screen.getByRole('button', { name: 'Alex' }));
    await user.click(screen.getByRole('button', { name: 'Liam' }));

    await user.click(screen.getByRole('button', { name: 'Alex' }));
    await user.click(screen.getByRole('button', { name: 'Maya' }));

    await user.click(screen.getByRole('button', { name: 'Alex' }));
    await user.click(screen.getByRole('button', { name: 'Sam' }));

    await user.click(screen.getByRole('button', { name: /Try a draw/i }));

    await waitFor(
      () => {
        expect(screen.getByText(/zero eligible recipients/i)).toBeInTheDocument();
      },
      { timeout: 2000 },
    );
  });
});
