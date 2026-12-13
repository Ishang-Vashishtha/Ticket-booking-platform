import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  apiRequest,
  clearAuthStorage,
  setAuthStorage,
  TOKEN_STORAGE_KEY,
} from '../src/api/client';

describe('API Client', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('automatically injects Authorization Bearer header when token is stored', async () => {
    setAuthStorage('jwt-abc-123', {
      id: 'u1',
      name: 'Aarav',
      email: 'aarav@ticketledger.local',
      role: 'user',
    });

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ events: [] }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await apiRequest('/events');

    expect(localStorage.getItem(TOKEN_STORAGE_KEY)).toBe('jwt-abc-123');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers).toMatchObject({
      Authorization: 'Bearer jwt-abc-123',
      'Content-Type': 'application/json',
    });
  });

  it('omits Authorization header when unauthenticated and clears storage cleanly', async () => {
    clearAuthStorage();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ status: 'ok' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await apiRequest('/health');

    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers).not.toHaveProperty('Authorization');
  });

  it('throws error message from backend JSON error envelope on non-OK responses', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 409,
      json: async () => ({
        error: {
          code: 'CONFLICT',
          message: 'Insufficient seats available',
        },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiRequest('/events/123/book', { method: 'POST' })).rejects.toThrow(
      'Insufficient seats available',
    );
  });
});
