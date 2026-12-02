// OAuth app sign-in return.
//
// api.clonex.wtf/oauth/authorize sends signed-out users to
//   https://gm.clonex.wtf/login?oauth_redirect=<req.originalUrl>
// Before this, /login fell through to the catch-all route and the parameter
// was dropped, so the user never got back to the app that asked.
//
// We only ever send people back to the API's own /oauth/authorize endpoint,
// so this can't be used as an open redirect. The value is kept in
// sessionStorage so it survives the wallet connect + signature steps.

const KEY = 'gm_oauth_return';
const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'https://api.clonex.wtf').replace(/\/+$/, '');

/** Returns an absolute https URL on the API's /oauth/authorize, or null. */
export function resolveOAuthReturn(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let url: URL;
  try {
    // Relative paths ("/oauth/authorize?...") resolve against the API origin.
    url = new URL(raw, `${API_BASE}/`);
  } catch {
    return null;
  }
  const api = new URL(`${API_BASE}/`);
  if (url.origin !== api.origin) return null;
  if (url.pathname !== '/oauth/authorize') return null; // routes/oauth.js, mounted at /oauth
  return url.toString();
}

export function captureOAuthReturn(raw: string | null | undefined): void {
  const target = resolveOAuthReturn(raw);
  if (!target) return;
  try {
    sessionStorage.setItem(KEY, target);
  } catch {
    /* storage blocked: the user can restart sign-in from the app */
  }
}

export function peekOAuthReturn(): string | null {
  try {
    return resolveOAuthReturn(sessionStorage.getItem(KEY));
  } catch {
    return null;
  }
}

/** Reads and clears the pending return, so it is used once. */
export function takeOAuthReturn(): string | null {
  const target = peekOAuthReturn();
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
  return target;
}
