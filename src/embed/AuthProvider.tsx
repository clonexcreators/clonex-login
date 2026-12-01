'use client';

// CloneX Universal Login — Embed Auth Provider
// Zero external wallet dependencies. Uses window.ethereum directly.
// Source of truth: gm-login (do NOT edit in consumer apps)
//
// Features:
//   - Cookie-based SSO via .clonex.wtf httpOnly cookie
//   - Instant UI commit from enriched verify response (Option A)
//   - Background refreshSession confirms session, never reverts committed state
//   - Cross-tab sync via BroadcastChannel + localStorage fallback
//   - Dispatches 'clonex:auth-changed' after login/logout for intra-app updates
//   - AbortController for stale request cancellation
//   - Silent 401 handling (expected for anonymous visitors)
//   - DEBUG_AUTH gating on all console output

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
} from 'react';
import { CloneXEmbedClient } from './apiClient';
import { AUTH_CHANGED_EVENT } from './types';
import type {
  AuthStatus,
  AuthSession,
  UseAuthReturn,
  WalletConnectConfig,
} from './types';

const DEBUG_AUTH =
  typeof process !== 'undefined' &&
  (process.env?.NEXT_PUBLIC_DEBUG_AUTH === 'true' ||
   process.env?.VITE_DEBUG_AUTH === 'true');

/* ─── Cross-tab channel name ─── */
const CHANNEL_NAME = 'clonex-auth';
const LS_HINT_KEY = 'clonex_last_auth_hint';
const COMMIT_GUARD_MS = 2000; // 2s guard after commit — don't downgrade

/* ─── Context ─── */
const AuthContext = createContext<UseAuthReturn | null>(null);

/** Separate context for config that LoginModal needs (walletConnect) */
const ConfigContext = createContext<EmbedAuthConfig | undefined>(undefined);

/* ─── Config ─── */
export interface EmbedAuthConfig {
  /** API base URL (default: https://api.clonex.wtf) */
  apiBase?: string;
  /** WalletConnect v2 config — if omitted, WalletConnect button is hidden */
  walletConnect?: WalletConnectConfig;
}

/* ─── Provider ─── */
export function EmbedAuthProvider({
  children,
  config,
}: {
  children: React.ReactNode;
  config?: EmbedAuthConfig;
}) {
  const apiBase = config?.apiBase || 'https://api.clonex.wtf';
  const client = useMemo(() => new CloneXEmbedClient(apiBase), [apiBase]);

  const [status, setStatus] = useState<AuthStatus>('loading');
  const [session, setSession] = useState<AuthSession | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Skip flag: prevents redundant refreshSession when we just dispatched auth-changed
  const skipNextEventRef = useRef(false);

  // Commit guard: timestamp of last commitSession — prevents downgrade for 2s
  const commitTsRef = useRef(0);

  // BroadcastChannel ref
  const channelRef = useRef<BroadcastChannel | null>(null);

  /* ── Broadcast auth change: intra-app (window event) + cross-tab (BroadcastChannel) ── */
  const broadcastAuthChange = useCallback((detail?: AuthSession | null) => {
    skipNextEventRef.current = true;
    window.dispatchEvent(new CustomEvent(AUTH_CHANGED_EVENT, { detail }));

    // Cross-tab: BroadcastChannel
    try {
      channelRef.current?.postMessage({ type: 'auth-changed' });
    } catch { /* channel may be closed */ }

    // Cross-tab fallback: localStorage event (fires in other tabs)
    try {
      localStorage.setItem('clonex_auth_signal', Date.now().toString());
    } catch { /* localStorage may be blocked */ }
  }, []);

  /* ── Save auth hint to localStorage (non-sensitive) ── */
  const saveAuthHint = useCallback((wallet: string | null) => {
    try {
      if (wallet) {
        localStorage.setItem(LS_HINT_KEY, JSON.stringify({ ts: Date.now(), wallet }));
      } else {
        localStorage.removeItem(LS_HINT_KEY);
      }
    } catch { /* localStorage may be blocked */ }
  }, []);

  /* ── commitSession: immediately set auth state from verify response ── */
  const commitSession = useCallback((nextSession: AuthSession) => {
    commitTsRef.current = Date.now();
    setSession(nextSession);
    setStatus('authenticated');
    broadcastAuthChange(nextSession);
    saveAuthHint(nextSession.wallet);

    if (DEBUG_AUTH) {
      console.info('[EmbedAuth] committed session', {
        wallet: nextSession.wallet,
        hasProfile: !!nextSession.profile?.displayName,
      });
    }
  }, [broadcastAuthChange, saveAuthHint]);

  /* ── refreshSession: fetch /v1/session/me (background confirmation) ── */
  const refreshSession = useCallback(async (opts?: { silent?: boolean }) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const data = await client.checkSession();

      // Abort guard
      if (controller.signal.aborted) return;

      if (data) {
        setSession(data);
        setStatus('authenticated');
        commitTsRef.current = 0; // clear guard — server confirmed
        saveAuthHint(data.wallet);
      } else {
        // CRITICAL: If we JUST committed (within 2s), do NOT downgrade.
        // The cookie may not have propagated yet.
        const timeSinceCommit = Date.now() - commitTsRef.current;
        if (commitTsRef.current > 0 && timeSinceCommit < COMMIT_GUARD_MS) {
          if (DEBUG_AUTH) console.warn('[EmbedAuth] session/me returned null within commit guard, skipping downgrade');
          // Schedule a retry after the guard window expires
          setTimeout(async () => {
            try {
              const retryData = await client.checkSession();
              if (retryData) {
                setSession(retryData);
                setStatus('authenticated');
                saveAuthHint(retryData.wallet);
              } else {
                // Guard expired, accept the downgrade
                commitTsRef.current = 0;
                setSession(null);
                setStatus('unauthenticated');
                saveAuthHint(null);
              }
            } catch { /* ignore retry errors */ }
          }, COMMIT_GUARD_MS - timeSinceCommit + 100);
          return;
        }

        if (!opts?.silent) {
          setSession(null);
          setStatus('unauthenticated');
          saveAuthHint(null);
        }
      }
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (DEBUG_AUTH) console.warn('[EmbedAuth] session check failed:', err);
      // Don't downgrade during commit guard
      if (commitTsRef.current > 0 && (Date.now() - commitTsRef.current) < COMMIT_GUARD_MS) return;
      if (!opts?.silent) {
        setSession(null);
        setStatus('unauthenticated');
      }
    }
  }, [client, saveAuthHint]);

  /* ── login: verify → commitSession (immediate) → refreshSession (background) ── */
  const login = useCallback(
    async (address: string, signature: string, nonce: string): Promise<boolean> => {
      try {
        const res = await client.verify(address, signature, nonce);
        if (!res.success) {
          if (DEBUG_AUTH) console.warn('[EmbedAuth] verify: success=false');
          return false;
        }

        // OPTION A: If verify returns enriched session, commit IMMEDIATELY
        if (res.session && res.session.authenticated && res.session.wallet) {
          commitSession(res.session);
          // Background confirmation — non-blocking, does NOT revert committed state
          refreshSession({ silent: true }).catch(() => {});
          return true;
        }

        // Fallback: no enriched session — use old refreshSession path
        await refreshSession();
        broadcastAuthChange();
        return true;
      } catch (err) {
        if (DEBUG_AUTH) console.warn('[EmbedAuth] verify error:', err);
        return false;
      }
    },
    [client, commitSession, refreshSession, broadcastAuthChange],
  );

  /* ── logout ── */
  const logout = useCallback(async () => {
    await client.logout();
    commitTsRef.current = 0;
    setSession(null);
    setStatus('unauthenticated');
    broadcastAuthChange(null);
    saveAuthHint(null);
  }, [client, broadcastAuthChange, saveAuthHint]);

  /* ── On mount: bootstrap session + set up cross-tab sync ── */
  useEffect(() => {
    // Bootstrap: check session from cookie
    refreshSession();

    // ── Intra-app: listen for auth-changed events ──
    const windowHandler = () => {
      if (skipNextEventRef.current) {
        skipNextEventRef.current = false;
        return;
      }
      refreshSession();
    };
    window.addEventListener(AUTH_CHANGED_EVENT, windowHandler);

    // ── Cross-tab: BroadcastChannel ──
    let channel: BroadcastChannel | null = null;
    try {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channelRef.current = channel;
      channel.onmessage = (e) => {
        if (e.data?.type === 'auth-changed') {
          refreshSession({ silent: true });
        }
      };
    } catch {
      // BroadcastChannel not available — fall back to localStorage
    }

    // ── Cross-tab fallback: localStorage storage event ──
    const storageHandler = (e: StorageEvent) => {
      if (e.key === 'clonex_auth_signal') {
        refreshSession({ silent: true });
      }
    };
    window.addEventListener('storage', storageHandler);

    return () => {
      window.removeEventListener(AUTH_CHANGED_EVENT, windowHandler);
      window.removeEventListener('storage', storageHandler);
      abortRef.current?.abort();
      try { channel?.close(); } catch { /* ignore */ }
      channelRef.current = null;
    };
  }, [refreshSession]);

  /* ── Context value ── */
  const value = useMemo<UseAuthReturn>(
    () => ({
      status,
      wallet: session?.wallet,
      profile: session?.profile,
      roles: session?.roles ?? [],
      collections: session?.collections ?? {},
      collectionsBreakdown: session?.collectionsBreakdown,
      nftCount: session?.nftCount ?? 0,
      nfts: session?.nfts ?? [],
      updatedAt: session?.updatedAt,
      refreshSession,
      login,
      logout,
    }),
    [status, session, refreshSession, login, logout],
  );

  return React.createElement(
    ConfigContext.Provider,
    { value: config },
    React.createElement(AuthContext.Provider, { value }, children),
  );
}

/* ── Hook ── */
export function useEmbedAuth(): UseAuthReturn {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useEmbedAuth must be used inside <EmbedAuthProvider>');
  return ctx;
}

/** Read embed config (used by LoginModal to get walletConnect config) */
export function useEmbedConfig(): EmbedAuthConfig | undefined {
  return useContext(ConfigContext);
}
