// CloneX Universal Login — Embed Types
// Zero external dependencies. Compatible with any React app.
// Source of truth: gm-login (do NOT edit in consumer apps)

/* ─── Auth Status ─── */
export type AuthStatus = 'loading' | 'unauthenticated' | 'authenticated';

/* ─── Login Modal State Machine ─── */
export type LoginModalState =
  | 'idle'
  | 'connect_wallet'
  | 'await_signature'
  | 'verifying'
  | 'connected'
  | 'error';

/* ─── Profile ─── */
export interface AuthProfile {
  displayName: string | null;
  avatar: string | null;
  gmPoints: number;
}

/* ─── Collections Breakdown (owned vs delegated) ─── */
export interface CollectionsBreakdown {
  owned: Record<string, number>;
  delegated: Record<string, number>;
}

/* ─── Individual NFT Item (from session/me) ─── */
export interface NFTItem {
  tokenId: string;
  contract: string;
  collection: string;
  ownership: 'owned' | 'delegated';
  image: string | null;
  /** Full-resolution image (Arweave/original) — use for hero display */
  imageFull?: string | null;
  name: string | null;
  traits: Record<string, unknown> | null;
}

/* ─── Session (from /v1/session/me OR enriched verify response) ─── */
export interface AuthSession {
  authenticated: boolean;
  wallet: string;
  roles: string[];
  profile: AuthProfile;
  collections: Record<string, number>;
  /** Per-collection owned vs delegated counts */
  collectionsBreakdown?: CollectionsBreakdown;
  nftCount: number;
  /** Individual NFT items for collection display */
  nfts?: NFTItem[];
  /** ISO timestamp from enriched verify response */
  updatedAt?: string;
}

/* ─── Nonce Response ─── */
export interface NonceResponse {
  success: boolean;
  nonce: string;
  message: string;
  expiresAt: string;
  walletAddress: string;
}

/* ─── Verify Response (enriched — includes session for immediate UI commit) ─── */
export interface VerifyResponse {
  success: boolean;
  user?: {
    walletAddress: string;
    hasAccess: boolean;
    collections: Record<string, number>;
  };
  /** Enriched session payload — same shape as /v1/session/me response.
   *  Present on success so the frontend can commit auth state immediately. */
  session?: AuthSession;
  error?: string;
}

/* ─── Auth Store Return ─── */
export interface UseAuthReturn {
  status: AuthStatus;
  wallet?: string;
  profile?: AuthProfile;
  roles: string[];
  collections: Record<string, number>;
  /** Per-collection owned vs delegated counts */
  collectionsBreakdown?: CollectionsBreakdown;
  nftCount: number;
  /** Individual NFT items for collection display */
  nfts: NFTItem[];
  /** ISO timestamp of last session update (from enriched verify or session/me) */
  updatedAt?: string;
  refreshSession: () => Promise<void>;
  login: (address: string, signature: string, nonce: string) => Promise<boolean>;
  logout: () => Promise<void>;
}

/* ─── Error Info ─── */
export interface ErrorInfo {
  title: string;
  message: string;
  showInstall?: boolean;
}

/* ─── Ethereum Provider (injected or WalletConnect) ─── */
export interface EthereumProvider {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
  on?: (event: string, handler: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, handler: (...args: unknown[]) => void) => void;
  isMetaMask?: boolean;
  /** WalletConnect providers expose disconnect() for session cleanup */
  disconnect?: () => Promise<void>;
}

/* ─── WalletConnect Config (passed by consuming app via EmbedAuthConfig) ─── */
export interface WalletConnectConfig {
  /** Reown (WalletConnect) project ID — from env config, never hardcoded */
  projectId: string;
  /** Chain IDs to support (default: [1] = Ethereum mainnet) */
  chains?: number[];
}

declare global {
  interface Window {
    ethereum?: EthereumProvider;
  }
}

/* ─── Custom Events ─── */

/** Dispatched after login / logout so all components re-render instantly */
export const AUTH_CHANGED_EVENT = 'clonex:auth-changed';

/** Dispatched to open the login modal from anywhere in the app */
export const OPEN_LOGIN_MODAL_EVENT = 'clonex:openLoginModal';
