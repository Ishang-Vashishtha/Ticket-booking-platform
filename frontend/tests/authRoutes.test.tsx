import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider, useAuth } from '../src/context/AuthContext';
import { ProtectedRoute } from '../src/components/layout/ProtectedRoute';
import { AdminRoute } from '../src/components/layout/AdminRoute';
import { authApi } from '../src/api/authApi';

vi.mock('../src/api/authApi', () => ({
  authApi: {
    login: vi.fn(),
    register: vi.fn(),
  },
}));

function AuthHarness() {
  const { user, isAuthenticated, login, register, logout } = useAuth();
  return (
    <div>
      <div data-testid="auth-state">
        {isAuthenticated ? `${user?.email}:${user?.role}` : 'anonymous'}
      </div>
      <button
        type="button"
        onClick={() =>
          void login({ email: 'aarav@ticketledger.local', password: 'UserPassword123!' })
        }
      >
        Trigger Login
      </button>
      <button
        type="button"
        onClick={() =>
          void register({
            name: 'New User',
            email: 'new@ticketledger.local',
            password: 'UserPassword123!',
          })
        }
      >
        Trigger Register
      </button>
      <button type="button" onClick={logout}>
        Trigger Logout
      </button>
    </div>
  );
}

describe('AuthContext, ProtectedRoute & AdminRoute', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('transitions auth state on login, register, and logout', async () => {
    const user = userEvent.setup();
    vi.mocked(authApi.login).mockResolvedValue({
      token: 'login-token',
      user: {
        id: 'u1',
        name: 'Aarav',
        email: 'aarav@ticketledger.local',
        role: 'user',
      },
    });
    vi.mocked(authApi.register).mockResolvedValue({
      token: 'reg-token',
      user: {
        id: 'u2',
        name: 'New User',
        email: 'new@ticketledger.local',
        role: 'user',
      },
    });

    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>,
    );

    expect(screen.getByTestId('auth-state')).toHaveTextContent('anonymous');

    await user.click(screen.getByText('Trigger Login'));
    await waitFor(() =>
      expect(screen.getByTestId('auth-state')).toHaveTextContent(
        'aarav@ticketledger.local:user',
      ),
    );

    await user.click(screen.getByText('Trigger Logout'));
    expect(screen.getByTestId('auth-state')).toHaveTextContent('anonymous');

    await user.click(screen.getByText('Trigger Register'));
    await waitFor(() =>
      expect(screen.getByTestId('auth-state')).toHaveTextContent(
        'new@ticketledger.local:user',
      ),
    );
  });

  it.each(['/events', '/bookings', '/admin'])(
    'redirects unauthenticated visitors away from %s to /auth',
    (restrictedPath) => {
      render(
        <MemoryRouter initialEntries={[restrictedPath]}>
          <AuthProvider>
            <Routes>
              <Route path="/auth" element={<div>Auth Gate</div>} />
              <Route element={<ProtectedRoute />}>
                <Route path="/events" element={<div>Events Secret</div>} />
                <Route path="/bookings" element={<div>Bookings Secret</div>} />
                <Route element={<AdminRoute />}>
                  <Route path="/admin" element={<div>Admin Secret</div>} />
                </Route>
              </Route>
            </Routes>
          </AuthProvider>
        </MemoryRouter>,
      );

      expect(screen.getByText('Auth Gate')).toBeInTheDocument();
    },
  );

  it('prevents non-admin user accounts from accessing /admin', () => {
    localStorage.setItem('ticket_ledger_token', 'user-jwt');
    localStorage.setItem(
      'ticket_ledger_user',
      JSON.stringify({
        id: 'u1',
        name: 'Aarav',
        email: 'aarav@ticketledger.local',
        role: 'user',
      }),
    );

    render(
      <MemoryRouter initialEntries={['/admin']}>
        <AuthProvider>
          <Routes>
            <Route path="/events" element={<div>Events Dashboard</div>} />
            <Route element={<ProtectedRoute />}>
              <Route element={<AdminRoute />}>
                <Route path="/admin" element={<div>Admin Secret</div>} />
              </Route>
            </Route>
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(screen.queryByText('Admin Secret')).not.toBeInTheDocument();
    expect(screen.getByText('Events Dashboard')).toBeInTheDocument();
  });
});
