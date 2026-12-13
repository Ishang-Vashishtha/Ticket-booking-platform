import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from '../src/App';

describe('App baseline', () => {
  it('renders TicketLedger brand and 3D stage hero', () => {
    render(<App />);
    expect(screen.getByText(/TicketLedger/i)).toBeInTheDocument();
    expect(screen.getByText(/Front-Row Access, Zero Oversells/i)).toBeInTheDocument();
  });
});
