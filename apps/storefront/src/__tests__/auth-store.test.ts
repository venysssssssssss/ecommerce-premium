import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockFetch = vi.fn();
global.fetch = mockFetch;

import { useAuthStore } from '@/lib/auth-store';

const registeredUser = {
  id: 'customer-1',
  name: 'João Cliente E2E',
  email: 'joao@example.com',
  role: 'customer',
  is_admin: false,
  is_active: true,
};

describe('auth-store register', () => {
  beforeEach(() => {
    mockFetch.mockReset();
    localStorage.clear();
    useAuthStore.setState({ token: null, user: null, isAuthenticated: false });
  });

  it('registers a customer with phone and stores the customer session', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        access_token: 'customer-token',
        refresh_token: 'customer-refresh-token',
        token_type: 'bearer',
        user: registeredUser,
      }),
    });

    await useAuthStore
      .getState()
      .register('João Cliente E2E', 'joao@example.com', 'Password@2026!', '11966666666');

    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining('/auth/register'),
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          name: 'João Cliente E2E',
          email: 'joao@example.com',
          password: 'Password@2026!',
          phone: '11966666666',
          whatsapp_opt_in: false,
        }),
      })
    );
    expect(useAuthStore.getState()).toMatchObject({
      token: 'customer-token',
      user: registeredUser,
      isAuthenticated: true,
    });
  });

  it('sends WhatsApp opt-in when the customer consents during registration', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        access_token: 'customer-token',
        refresh_token: 'customer-refresh-token',
        token_type: 'bearer',
        user: registeredUser,
      }),
    });

    await useAuthStore
      .getState()
      .register('João Cliente E2E', 'joao@example.com', 'Password@2026!', '11966666666', true);

    expect(mockFetch).toHaveBeenCalledWith(
      expect.stringContaining('/auth/register'),
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          name: 'João Cliente E2E',
          email: 'joao@example.com',
          password: 'Password@2026!',
          phone: '11966666666',
          whatsapp_opt_in: true,
        }),
      })
    );
  });

  it('surfaces duplicated email errors without replacing them with a generic message', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 409,
      json: async () => ({ detail: 'Email already registered' }),
    });

    await expect(
      useAuthStore
        .getState()
        .register('João Cliente E2E', 'duplicado@example.com', 'Password@2026!', '11966666666')
    ).rejects.toThrow('Email already registered');
  });

  it('surfaces weak password validation errors from FastAPI detail arrays', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 422,
      json: async () => ({
        detail: [
          {
            type: 'string_too_short',
            loc: ['body', 'password'],
            msg: 'String should have at least 8 characters',
          },
        ],
      }),
    });

    await expect(
      useAuthStore.getState().register('João Cliente E2E', 'fraca@example.com', '123', '')
    ).rejects.toThrow('String should have at least 8 characters');
  });
});
