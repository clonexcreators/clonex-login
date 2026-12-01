// CloneX Universal Login — Embed Module
// Version: 3.0.0
//
// Lightweight embeddable auth module. Supports injected wallets + WalletConnect v2.
// Uses window.ethereum directly — zero wallet library dependencies.
// WalletConnect SDK is lazy-loaded only when user clicks WalletConnect button.
// Source of truth: gm-login (do NOT edit in consumer apps)
//
// Usage in consumer apps (e.g. clonex-shell):
//
//   import '@/lib/universal-login-embed/embed.css';
//   import {
//     EmbedAuthProvider,
//     useEmbedAuth,
//     LoginModal,
//     SignInButton,
//     DNAIcon,
//     OPEN_LOGIN_MODAL_EVENT,
//     AUTH_CHANGED_EVENT,
//   } from '@/lib/universal-login-embed';
//
//   // Wrap your app:
//   <EmbedAuthProvider config={{
//     apiBase: 'https://api.clonex.wtf',
//     walletConnect: { projectId: process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID },
//   }}>
//     <SignInButton />
//     <LoginModal isOpen={open} onClose={() => setOpen(false)} />
//   </EmbedAuthProvider>

// ── Provider + Hook ──
export { EmbedAuthProvider, useEmbedAuth, useEmbedConfig } from './AuthProvider';
export type { EmbedAuthConfig } from './AuthProvider';

// ── Components ──
export { default as LoginModal } from './LoginModal';
export { SignInButton } from './SignInButton';

// ── Icons ──
export { DNAIcon } from './assets/dnaIcon';

// ── Provider detection ──
export { getInjectedProvider, getWalletConnectProvider } from './provider';
export type { ProviderResult } from './provider';

// ── API Client ──
export { CloneXEmbedClient } from './apiClient';

// ── Types ──
export type {
  AuthStatus,
  AuthSession,
  AuthProfile,
  CollectionsBreakdown,
  UseAuthReturn,
  LoginModalState,
  NonceResponse,
  VerifyResponse,
  ErrorInfo,
  EthereumProvider,
  WalletConnectConfig,
} from './types';

// ── Events ──
export { AUTH_CHANGED_EVENT, OPEN_LOGIN_MODAL_EVENT } from './types';
