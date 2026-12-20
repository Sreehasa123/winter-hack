import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import {
  EXCHANGE_STEPS,
  ExchangeJourneyBar,
  ExchangeStepFooter,
} from '../src/components/layout/ExchangeJourneyBar';

describe('Sequential Exchange Journey Navigation', () => {
  it('advances step-by-step from Private Wishlist through Memory Wall without going back', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/exchange/demo-global-2026/wishlist']}>
        <ExchangeJourneyBar />
        <Routes>
          <Route
            path="/exchange/:exchangeId/:step"
            element={<div data-testid="step-page">Active Page</div>}
          />
        </Routes>
        <ExchangeStepFooter />
      </MemoryRouter>,
    );

    expect(screen.getByText('Step 1 of 7')).toBeInTheDocument();

    for (let i = 0; i < EXCHANGE_STEPS.length - 1; i++) {
      const nextStep = EXCHANGE_STEPS[i + 1]!;
      await user.click(
        screen.getByRole('button', { name: new RegExp(`Continue to ${nextStep.label}`) }),
      );
      expect(screen.getByText(`Step ${i + 2} of 7`)).toBeInTheDocument();
    }

    expect(
      screen.getByRole('button', { name: /Finish & Return to Dashboard/i }),
    ).toBeInTheDocument();
  });
});
