import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import App from '../src/App';

describe('App baseline', () => {
  it('renders application heading', () => {
    render(<App />);
    expect(screen.getByText(/Event Ticket Booking System/i)).toBeInTheDocument();
  });
});
