// CloneX Universal Login — Desktop Authorization Page
//
// Mounted at `/desktop-auth`. Entered when the CloneOS desktop app
// opens the system browser to:
//
//   https://gm.clonex.wtf/desktop-auth?state=<csrf>&redirect=cloneos://auth/callback
//
// Responsibilities:
//   1. Validate the redirect scheme is `cloneos://` (open-redirect guard).
//   2. Validate `state` looks well-formed before echoing it back.
//   3. If the visitor is not yet signed in, prompt them via the standard
//      EmbedAuth flow (reuses LoginModal — same SIWE path as the navbar).
//   4. Once authenticated, GET /v1/session/desktop-token (cookie auth)
//      and 302 the browser to `${redirect}?token=...&state=...`.
//   5. Provide a manual "Open CloneOS" fallback if the OS prompt is
//      dismissed.
//
// This page is intentionally chrome-free (no navbar, no DNA theming
// distractions) so the security context is unambiguous.

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useEmbedAuth, useEmbedConfig } from '../embed/AuthProvider';
import LoginModal from '../embed/LoginModal';
import { DNAIcon } from '../embed/assets/dnaIcon';

const STATE_PATTERN = /^[A-Za-z0-9._~-]{8,128}$/;

type Phase =
  | 'invalid'
  | 'awaiting_signin'
  | 'minting_token'
  | 'redirecting'
  | 'redirect_failed'
  | 'mint_failed';

interface ValidatedParams {
  state: string;
  redirect: string;
}

function parseParams(): ValidatedParams | { error: string } {
  const url = new URL(window.location.href);
  const state = url.searchParams.get('state') || '';
  const redirect = url.searchParams.get('redirect') || '';

  if (!state || !STATE_PATTERN.test(state)) {
    return { error: 'Missing or malformed `state` parameter.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(redirect);
  } catch {
    return { error: '`redirect` is not a valid URL.' };
  }

  if (parsed.protocol !== 'cloneos:') {
    return {
      error: `Only cloneos:// redirects are accepted. Got ${parsed.protocol || '(none)'}`,
    };
  }

  return { state, redirect };
}

function buildRedirectUrl(redirect: string, token: string, state: string): string {
  const sep = redirect.includes('?') ? '&' : '?';
  return `${redirect}${sep}token=${encodeURIComponent(token)}&state=${encodeURIComponent(state)}`;
}

export const DesktopAuth: React.FC = () => {
  const { status, wallet, profile } = useEmbedAuth();
  const config = useEmbedConfig();
  const apiBase = config?.apiBase || 'https://api.clonex.wtf';

  const params = useMemo(parseParams, []);
  const [phase, setPhase] = useState<Phase>('awaiting_signin');
  const [error, setError] = useState<string | null>(null);
  const [redirectUrl, setRedirectUrl] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);

  // Bail out immediately on bad params.
  useEffect(() => {
    if ('error' in params) {
      setPhase('invalid');
      setError(params.error);
    }
  }, [params]);

  const isAuthenticated = status === 'authenticated' && !!wallet;

  // Auto-close the login modal once the SIWE flow completes so the
  // handoff status is visible underneath.
  useEffect(() => {
    if (isAuthenticated) setShowModal(false);
  }, [isAuthenticated]);

  // Once authenticated and params are valid, mint a desktop token and redirect.
  // We use a ref guard (not the phase state) so that the setPhase call inside
  // the effect doesn't retrigger the effect → cleanup → cancelled-flag loop.
  const mintStartedRef = useRef(false);
  useEffect(() => {
    if (phase === 'invalid' || !('state' in params)) return;
    if (!isAuthenticated) return;
    if (mintStartedRef.current) return;
    mintStartedRef.current = true;

    setPhase('minting_token');

    (async () => {
      try {
        const resp = await fetch(`${apiBase}/v1/session/desktop-token`, {
          credentials: 'include',
          cache: 'no-store',
        });
        if (!resp.ok) {
          const body = await resp.json().catch(() => ({}));
          throw new Error(body.error || body.message || `HTTP ${resp.status}`);
        }
        const data = (await resp.json()) as { token?: string };
        if (!data.token) throw new Error('Server did not return a token.');

        const url = buildRedirectUrl(params.redirect, data.token, params.state);
        setRedirectUrl(url);
        setPhase('redirecting');

        // Fire the deep link. Brave will prompt the user to open CloneOS.
        // We use a soft timeout to detect when the OS prompt was dismissed
        // and surface the manual fallback button.
        window.location.href = url;

        window.setTimeout(() => {
          if (document.visibilityState === 'visible') {
            setPhase('redirect_failed');
          }
        }, 3500);
      } catch (err) {
        mintStartedRef.current = false; // allow retry on failure
        setPhase('mint_failed');
        setError(err instanceof Error ? err.message : String(err));
      }
    })();
  }, [isAuthenticated, params, apiBase, phase]);

  const openLogin = useCallback(() => setShowModal(true), []);
  const retry = useCallback(() => {
    if (redirectUrl) window.location.href = redirectUrl;
  }, [redirectUrl]);

  if (phase === 'invalid' || 'error' in params) {
    return (
      <Shell>
        <Header subtitle="Authorization request rejected" />
        <Body>
          <p className="text-sm" style={{ color: 'var(--lux-text-muted)' }}>
            CloneOS sent us a malformed authorization request.
          </p>
          <ErrorBox>{error || 'Unknown error'}</ErrorBox>
          <p className="text-xs mt-4" style={{ color: 'var(--lux-text-muted)' }}>
            If you arrived here unexpectedly, close this tab. Nothing has
            been authorized.
          </p>
        </Body>
      </Shell>
    );
  }

  if (!('state' in params)) return null; // narrow guard

  return (
    <Shell>
      <Header subtitle="Authorize CloneOS desktop" />

      <Body>
        <ConsentSummary redirect={params.redirect} wallet={isAuthenticated ? wallet : null} profile={profile} />

        {!isAuthenticated && (
          <>
            <p className="text-sm mb-4" style={{ color: 'var(--lux-text-muted)' }}>
              Sign in with your CloneX wallet to hand a session to the
              desktop app. The token is short-lived and bound to your
              wallet.
            </p>
            <PrimaryButton onClick={openLogin}>Sign in to authorize</PrimaryButton>
          </>
        )}

        {phase === 'minting_token' && (
          <Status text="Issuing a desktop session token…" />
        )}

        {phase === 'redirecting' && (
          <Status text="Returning you to CloneOS…">
            <p className="text-xs mt-3" style={{ color: 'var(--lux-text-muted)' }}>
              If your browser prompts you to open CloneOS, click Allow.
            </p>
          </Status>
        )}

        {phase === 'redirect_failed' && redirectUrl && (
          <>
            <Status text="CloneOS didn't open automatically." />
            <p className="text-xs mt-3 mb-4" style={{ color: 'var(--lux-text-muted)' }}>
              Click the button below to retry the handoff. If that still
              doesn't work, make sure CloneOS is installed.
            </p>
            <PrimaryButton onClick={retry}>Open CloneOS</PrimaryButton>
          </>
        )}

        {phase === 'mint_failed' && (
          <>
            <Status text="Could not issue a desktop token." />
            <ErrorBox>{error || 'Unknown error'}</ErrorBox>
            <p className="text-xs mt-3" style={{ color: 'var(--lux-text-muted)' }}>
              Your wallet session is still active here in the browser —
              this only blocks the handoff to CloneOS.
            </p>
          </>
        )}
      </Body>

      <LoginModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        apiBase={apiBase}
        position="center"
      />
    </Shell>
  );
};

export default DesktopAuth;

/* ─────────────────────────────────────────────────────────── */

const Shell: React.FC<React.PropsWithChildren> = ({ children }) => (
  <div
    className="min-h-screen flex items-center justify-center p-4"
    style={{ background: 'var(--lux-bg, #F9F8F5)' }}
  >
    <div
      className="max-w-lg w-full bg-white/90 backdrop-blur-md rounded-2xl border shadow-lg p-8"
      style={{ borderColor: 'var(--lux-border, rgba(0,0,0,0.06))' }}
    >
      {children}
    </div>
  </div>
);

const Header: React.FC<{ subtitle: string }> = ({ subtitle }) => (
  <header className="mb-6 flex items-center gap-3">
    <DNAIcon width={28} height={28} style={{ color: 'var(--accent, #5DA3FF)' }} />
    <div>
      <div
        className="text-[10px] font-semibold uppercase"
        style={{ letterSpacing: '0.2em', color: 'var(--accent, #5DA3FF)' }}
      >
        CloneOS
      </div>
      <h1 className="text-xl font-light tracking-tight" style={{ color: 'var(--lux-text, #1A1A1A)' }}>
        {subtitle}
      </h1>
    </div>
  </header>
);

const Body: React.FC<React.PropsWithChildren> = ({ children }) => (
  <div className="space-y-1">{children}</div>
);

const ConsentSummary: React.FC<{
  redirect: string;
  wallet: string | null | undefined;
  profile: { displayName?: string | null; avatar?: string | null } | null | undefined;
}> = ({ redirect, wallet, profile }) => (
  <div
    className="rounded-xl p-4 mb-5 border"
    style={{
      background: 'rgba(93,163,255,0.05)',
      borderColor: 'rgba(93,163,255,0.15)',
    }}
  >
    <Row label="App" value="CloneOS desktop" />
    <Row label="Redirect" value={redirect} mono />
    <Row label="Scope" value="Read profile, list characters, edit profiles you own" />
    {wallet && (
      <Row
        label="Signing in as"
        value={profile?.displayName ?? `${wallet.slice(0, 6)}…${wallet.slice(-4)}`}
      />
    )}
  </div>
);

const Row: React.FC<{ label: string; value: string; mono?: boolean }> = ({ label, value, mono }) => (
  <div className="flex items-baseline justify-between gap-3 py-1 text-xs">
    <span
      className="uppercase font-semibold shrink-0"
      style={{ letterSpacing: '0.15em', color: 'var(--lux-text-muted, #6B6B6B)' }}
    >
      {label}
    </span>
    <span
      className={`text-right truncate ${mono ? 'font-mono' : ''}`}
      style={{ color: 'var(--lux-text, #1A1A1A)' }}
      title={value}
    >
      {value}
    </span>
  </div>
);

const PrimaryButton: React.FC<React.PropsWithChildren<{ onClick: () => void }>> = ({ children, onClick }) => (
  <button
    onClick={onClick}
    className="w-full px-6 py-3 rounded-lg font-semibold uppercase text-sm tracking-wider transition-all hover:brightness-110"
    style={{
      background: 'var(--accent, #5DA3FF)',
      color: 'var(--accent-contrast, #FFFFFF)',
      letterSpacing: '0.1em',
    }}
  >
    {children}
  </button>
);

const Status: React.FC<React.PropsWithChildren<{ text: string }>> = ({ text, children }) => (
  <div className="my-4">
    <div className="flex items-center gap-2 text-sm" style={{ color: 'var(--lux-text, #1A1A1A)' }}>
      <span
        className="inline-block w-2 h-2 rounded-full animate-pulse"
        style={{ background: 'var(--accent, #5DA3FF)' }}
      />
      {text}
    </div>
    {children}
  </div>
);

const ErrorBox: React.FC<React.PropsWithChildren> = ({ children }) => (
  <div
    className="mt-3 p-3 rounded-lg text-xs font-mono break-words"
    style={{
      background: 'rgba(239,68,68,0.05)',
      borderLeft: '3px solid #DC2626',
      color: '#B91C1C',
    }}
  >
    {children}
  </div>
);
