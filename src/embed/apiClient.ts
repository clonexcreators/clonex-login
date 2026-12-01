// CloneX Universal Login — Embed API Client
// Lightweight fetch wrapper. Zero external dependencies.
// Source of truth: gm-login (do NOT edit in consumer apps)
//
// All requests use credentials: 'include' for cookie-based SSO.
// All auth endpoints use cache: 'no-store' to prevent stale 401s.
// Session cookie domain: .clonex.wtf (httpOnly, set by backend)

import type { NonceResponse, VerifyResponse, AuthSession } from './types';

const DEBUG_AUTH =
  typeof process !== 'undefined' &&
  (process.env?.NEXT_PUBLIC_DEBUG_AUTH === 'true' ||
   process.env?.VITE_DEBUG_AUTH === 'true');

/* ─── Rate-limit state (module-level singleton) ─── */
const rateLimit = {
  nonceLastCall: 0,
  nonceMinInterval: 5000, // 5 seconds
  rateLimitedUntil: 0,
};

export class CloneXEmbedClient {
  private baseURL: string;

  constructor(baseURL = 'https://api.clonex.wtf') {
    this.baseURL = baseURL;
  }

  /* ─── Generic fetch (credentials + no-store for all auth calls) ─── */
  private async request<T>(
    path: string,
    init: RequestInit = {},
  ): Promise<T> {
    const url = `${this.baseURL}${path}`;
    const res = await fetch(url, {
      credentials: 'include',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json', ...init.headers as Record<string, string> },
      ...init,
    });

    if (res.status === 429) {
      const retryAfter = parseInt(res.headers.get('Retry-After') || '60', 10);
      rateLimit.rateLimitedUntil = Date.now() + retryAfter * 1000;
      throw new Error(`Rate limited. Retry in ${retryAfter}s.`);
    }

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      const err: any = new Error(body.error || body.message || `HTTP ${res.status}`);
      err.statusCode = res.status;
      throw err;
    }

    return res.json();
  }

  /* ─── Session check (/v1/session/me) ─── */
  async checkSession(): Promise<AuthSession | null> {
    try {
      const res = await fetch(`${this.baseURL}/v1/session/me`, {
        credentials: 'include',
        cache: 'no-store',
      });

      // 401 is expected for anonymous visitors — silent, return null
      if (res.status === 401) return null;

      if (!res.ok) {
        if (DEBUG_AUTH) console.warn(`[embed-client] session/me → ${res.status}`);
        return null;
      }

      const data: AuthSession = await res.json();
      return data.authenticated && data.wallet ? data : null;
    } catch (err) {
      if (DEBUG_AUTH) console.warn('[embed-client] session check failed:', err);
      return null;
    }
  }

  /* ─── Get nonce for wallet signing ─── */
  async getNonce(walletAddress: string): Promise<NonceResponse> {
    // Debounce
    const now = Date.now();
    if (now - rateLimit.nonceLastCall < rateLimit.nonceMinInterval) {
      throw new Error('Please wait a few seconds before trying again.');
    }
    if (rateLimit.rateLimitedUntil > now) {
      throw new Error('Rate limited. Please wait before trying again.');
    }
    rateLimit.nonceLastCall = now;

    return this.request<NonceResponse>('/api/auth/wallet/nonce', {
      method: 'POST',
      body: JSON.stringify({ walletAddress }),
    });
  }

  /* ─── Verify signature (sets httpOnly cookie) ─── */
  async verify(
    walletAddress: string,
    signature: string,
    nonce: string,
  ): Promise<VerifyResponse> {
    return this.request<VerifyResponse>('/api/auth/wallet/verify', {
      method: 'POST',
      body: JSON.stringify({ walletAddress, signature, nonce }),
    });
  }

  /* ─── Logout (clears session cookie) ─── */
  async logout(): Promise<void> {
    try {
      await this.request('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore — we clear local state regardless
    }
  }
}
