import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AuthProvider } from '../src/context/AuthContext';
import { HomePage } from '../src/pages/HomePage';

describe('HomePage 3D Stage Hero', () => {
  it('renders interactive stage canvas and lighting preset switches', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AuthProvider>
          <HomePage />
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(
      screen.getByRole('heading', { name: /Front-Row Access, Zero Oversells/i }),
    ).toBeInTheDocument();

    expect(
      screen.getByText(/Drag to orbit · Scroll to zoom · Click mic to pulse/i),
    ).toBeInTheDocument();

    const concertBtn = screen.getByRole('button', { name: /concert/i });
    const theatreBtn = screen.getByRole('button', { name: /theatre/i });
    expect(concertBtn).toBeInTheDocument();

    await user.click(theatreBtn);
    expect(theatreBtn.className).toContain('border-white/40');
  });
});
