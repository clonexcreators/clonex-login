'use client';

// CloneX Universal Login — Embed Login Modal
// Full auth modal using window.ethereum directly. Zero wallet library deps.
// Source of truth: gm-login (do NOT edit in consumer apps)
//
// State machine (strict transitions):
//   idle            → Modal open, waiting for user action
//   connect_wallet  → Requesting MetaMask/injected provider accounts
//   await_signature → Wallet connected, waiting for user to sign nonce
//   verifying       → Signature submitted, waiting for API verification
//   connected       → Authenticated — shows profile + menu
//   error           → Something failed — retry available
//
// Rules:
//   - NO wallet provider calls on mount or in useEffect
//   - All eth_ calls only fire on explicit button click
//   - Lists every installed browser wallet (EIP-6963 via discoverWallets()) so people with several
//     extensions pick the one they want instead of whichever grabbed window.ethereum; falls back to
//     getInjectedProvider() — no evmAsk or wallet selector libraries
//   - 20s timeout on wallet connect prevents stuck spinner
//   - User rejection (4001) shows friendly message + retry
//   - Missing wallet shows install link
//   - Modal close always resets state and clears timeouts
//   - Console noise only in DEBUG_AUTH mode

import React, { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { useEmbedAuth, useEmbedConfig } from './AuthProvider';
import { CloneXEmbedClient } from './apiClient';
import { getInjectedProvider, getWalletConnectProvider, discoverWallets, getLastWalletKey, rememberLastWallet, walletKey } from './provider';
import type { WalletOption } from './provider';
import { DNAIcon } from './assets/dnaIcon';
import type { LoginModalState, ErrorInfo, NonceResponse, EthereumProvider } from './types';

const DEBUG_AUTH =
  typeof process !== 'undefined' &&
  (process.env?.NEXT_PUBLIC_DEBUG_AUTH === 'true' ||
   process.env?.VITE_DEBUG_AUTH === 'true');

const CONNECT_TIMEOUT_MS = 20_000;

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** API base URL override (default: https://api.clonex.wtf) */
  apiBase?: string;
  /** Position mode: 'center' (default) for full-screen overlay, 'dropdown' for top-right navbar dropdown */
  position?: 'center' | 'dropdown';
}

export default function LoginModal({ isOpen, onClose, apiBase, position = 'center' }: LoginModalProps) {
  const { status, wallet, profile, roles, collections, collectionsBreakdown, nftCount, updatedAt, login, logout } = useEmbedAuth();
  const embedConfig = useEmbedConfig();
  const client = useMemo(
    () => new CloneXEmbedClient(apiBase || 'https://api.clonex.wtf'),
    [apiBase],
  );

  // Installed browser wallets, discovered when the modal opens (no wallet requests are made).
  const [wallets, setWallets] = useState<WalletOption[]>([]);
  const [walletsLoaded, setWalletsLoaded] = useState(false);
  const lastWalletRef = useRef<WalletOption | null>(null);
  const usedWalletConnectRef = useRef(false);
  useEffect(() => {
    if (!isOpen) return;
    let alive = true;
    discoverWallets().then((list) => {
      if (!alive) return;
      setWallets(list);
      setWalletsLoaded(true);
    });
    return () => { alive = false; };
  }, [isOpen]);
  const lastKey = isOpen ? getLastWalletKey() : null;
  const hasInjectedWallet = wallets.length > 0 || (!walletsLoaded && !!getInjectedProvider().provider);

  // WalletConnect is available if config provides a projectId
  const wcConfig = embedConfig?.walletConnect;
  const hasWalletConnect = !!wcConfig?.projectId;

  const [modalState, setModalState] = useState<LoginModalState>('idle');
  const [errorInfo, setErrorInfo] = useState<ErrorInfo | null>(null);
  const [connectedAddress, setConnectedAddress] = useState<string | null>(null);
  // Store the resolved provider so requestSignature can use it
  const providerRef = useRef<EthereumProvider | null>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  // ── Track mount state for async safety ──
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  // ── Clear any pending timeout ──
  const clearConnectTimeout = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }, []);

  // ── Full state reset ──
  const resetState = useCallback(() => {
    clearConnectTimeout();
    setModalState('idle');
    setErrorInfo(null);
    setConnectedAddress(null);
    providerRef.current = null;
    lastWalletRef.current = null;
    usedWalletConnectRef.current = false;
  }, [clearConnectTimeout]);

  // ── Close handler: always resets state ──
  const handleClose = useCallback(() => {
    resetState();
    onClose();
  }, [resetState, onClose]);

  // ── Reset modal state when opened ──
  useEffect(() => {
    if (isOpen) {
      if (status === 'authenticated') {
        setModalState('connected');
        setErrorInfo(null);
      } else {
        resetState();
      }
    } else {
      clearConnectTimeout();
    }
  }, [isOpen, status, resetState, clearConnectTimeout]);

  // ── Close on ESC ──
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, handleClose]);

  // ── Close on overlay click ──
  const handleOverlayClick = useCallback(
    (e: React.MouseEvent) => {
      if (e.target === overlayRef.current) handleClose();
    },
    [handleClose],
  );

  // ── Set error state ──
  const setError = useCallback(
    (title: string, message: string, showInstall = false) => {
      clearConnectTimeout();
      if (!mountedRef.current) return;
      setModalState('error');
      setErrorInfo({ title, message, showInstall });
    },
    [clearConnectTimeout],
  );

  // ── STEP 1: Connect the wallet the user picked (or the default injected one) ──
  const connectWallet = useCallback(async (choice?: WalletOption) => {
    setModalState('connect_wallet');
    setErrorInfo(null);

    usedWalletConnectRef.current = false;
    const picked = choice ?? lastWalletRef.current;
    if (choice) lastWalletRef.current = choice;
    const result = picked ? { provider: picked.provider, name: picked.name } : getInjectedProvider();

    if (!result.provider) {
      setError(
        'No injected wallet found',
        'Install MetaMask or another Ethereum wallet extension to continue.',
        true,
      );
      return;
    }

    const provider = result.provider;
    providerRef.current = provider;

    if (DEBUG_AUTH) console.debug(`[EmbedModal] using provider: ${result.name}`);

    clearConnectTimeout();
    timeoutRef.current = setTimeout(() => {
      if (!mountedRef.current) return;
      setError(
        'Connection timed out',
        'The wallet did not respond in time. Please try again or check your wallet extension.',
      );
    }, CONNECT_TIMEOUT_MS);

    try {
      const accounts = (await provider.request({
        method: 'eth_requestAccounts',
      })) as string[];

      clearConnectTimeout();
      if (!mountedRef.current) return;

      if (!accounts || accounts.length === 0) {
        setError('No accounts found', 'Your wallet returned no accounts. Please unlock your wallet and try again.');
        return;
      }

      const address = accounts[0];
      setConnectedAddress(address);
      await requestSignature(address);
    } catch (err: unknown) {
      clearConnectTimeout();
      if (!mountedRef.current) return;

      const error = err as { code?: number; message?: string };
      if (error.code === 4001) {
        setError('Connection declined', 'You rejected the wallet connection request. Click Retry to try again.');
        return;
      }

      if (DEBUG_AUTH) console.warn('[EmbedModal] connectWallet error:', error);
      setError('Wallet error', error.message || 'Failed to connect wallet. Please try again.');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clearConnectTimeout, setError]);

  // ── STEP 1b: Connect via WalletConnect (lazy-loaded) ──
  const connectViaWalletConnect = useCallback(async () => {
    if (!wcConfig) {
      setError('WalletConnect not configured', 'WalletConnect is not available. Please use an injected wallet.');
      return;
    }

    setModalState('connect_wallet');
    setErrorInfo(null);
    usedWalletConnectRef.current = true;

    try {
      const result = await getWalletConnectProvider(wcConfig);

      if (!result.provider) {
        setError(
          'WalletConnect failed',
          'Could not initialize WalletConnect. Please try again or use an injected wallet.',
        );
        return;
      }

      const provider = result.provider;
      providerRef.current = provider;

      if (DEBUG_AUTH) console.debug('[EmbedModal] using WalletConnect provider');

      // eth_requestAccounts triggers WalletConnect's built-in QR modal
      const accounts = (await provider.request({
        method: 'eth_requestAccounts',
      })) as string[];

      if (!mountedRef.current) return;

      if (!accounts || accounts.length === 0) {
        setError('No accounts found', 'WalletConnect returned no accounts. Please try again.');
        return;
      }

      const address = accounts[0];
      setConnectedAddress(address);
      await requestSignature(address);
    } catch (err: unknown) {
      if (!mountedRef.current) return;

      const error = err as { code?: number; message?: string };
      if (error.code === 4001 || error.message?.includes('rejected')) {
        setError('Connection declined', 'You rejected the WalletConnect request. Click Retry to try again.');
        return;
      }

      if (DEBUG_AUTH) console.warn('[EmbedModal] WalletConnect error:', error);
      setError('WalletConnect error', error.message || 'Failed to connect via WalletConnect. Please try again.');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wcConfig, setError, clearConnectTimeout]);

  // ── STEP 2-3: Request nonce + sign message ──
  const requestSignature = useCallback(
    async (address: string) => {
      if (!mountedRef.current) return;
      setModalState('await_signature');
      setErrorInfo(null);

      const provider = providerRef.current;
      if (!provider) {
        setError('Wallet error', 'Wallet provider was lost. Please try connecting again.');
        return;
      }

      try {
        const nonceData: NonceResponse = await client.getNonce(address);

        if (!nonceData.success || !nonceData.message) {
          setError('Invalid response', 'The server returned an invalid authentication challenge. Please try again.');
          return;
        }

        if (!mountedRef.current) return;

        const signature = (await provider.request({
          method: 'personal_sign',
          params: [nonceData.message, address],
        })) as string;

        if (!mountedRef.current) return;
        await verifySignature(address, signature, nonceData.nonce);
      } catch (err: unknown) {
        if (!mountedRef.current) return;
        const error = err as { code?: number; message?: string };

        if (error.code === 4001) {
          setError('Signature declined', 'You rejected the signature request. Your wallet is still connected — click Retry to sign again.');
          return;
        }

        if (DEBUG_AUTH) console.warn('[EmbedModal] requestSignature error:', error);
        setError('Signature failed', error.message || 'Failed to sign the authentication message. Please try again.');
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [client, setError],
  );

  // ── STEP 4-5: Verify signature + refresh session ──
  const verifySignature = useCallback(
    async (address: string, signature: string, nonce: string) => {
      if (!mountedRef.current) return;
      setModalState('verifying');

      const success = await login(address, signature, nonce);
      if (!mountedRef.current) return;

      if (success) {
        // Offer this wallet first next time.
        if (usedWalletConnectRef.current) rememberLastWallet('walletconnect');
        else if (lastWalletRef.current) rememberLastWallet(lastWalletRef.current);
        setModalState('connected');
        setErrorInfo(null);
      } else {
        setError('Verification failed', 'The server could not verify your signature. Please try again.');
      }
    },
    [login, setError],
  );

  // ── Retry from error state ──
  const handleRetry = useCallback(() => {
    setErrorInfo(null);
    if (connectedAddress) {
      requestSignature(connectedAddress);
    } else if (usedWalletConnectRef.current) {
      connectViaWalletConnect();
    } else {
      connectWallet();
    }
  }, [connectedAddress, requestSignature, connectWallet, connectViaWalletConnect]);

  const walletIcon = (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="M16 12h.01" />
    </svg>
  );

  // ── Disconnect ──
  const handleDisconnect = useCallback(async () => {
    // Clean up WalletConnect session if active
    if (providerRef.current?.disconnect) {
      try { await providerRef.current.disconnect(); } catch { /* ignore */ }
    }
    await logout();
    resetState();
    onClose();
  }, [logout, resetState, onClose]);

  // ── Don't render if not open ──
  if (!isOpen) return null;

  // ── Helpers ──
  const truncateAddress = (addr: string) =>
    `${addr.slice(0, 6)}...${addr.slice(-4)}`;

  const totalNfts = nftCount || Object.values(collections).reduce((s, n) => s + n, 0);

  const hasAdminAccess = roles?.some((r) =>
    ['admin', 'editor', 'moderator'].includes(r),
  );

  // Qualified user: holds 1+ CloneX or 1+ Animus (owned or delegated)
  const hasAccess = (collections.clonex || 0) + (collections.animus || 0) > 0;

  // Format session timestamp
  const sessionTimestamp = updatedAt
    ? new Date(updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : null;

  return (
    <div className={`ulm-overlay${position === 'dropdown' ? ' ulm-overlay--dropdown' : ''}`} ref={overlayRef} onClick={handleOverlayClick}>
      <div className={`ulm-modal${position === 'dropdown' ? ' ulm-modal--dropdown' : ''}`} role="dialog" aria-modal="true" aria-label="Universal Login">

        {/* ── Header ── */}
        <header className="ulm-header">
          <h2 className="ulm-title">
            {modalState === 'connected' ? 'Account' : 'Sign In'}
          </h2>
          <button className="ulm-close" onClick={handleClose} aria-label="Close">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </header>

        {/* ── IDLE STATE ── */}
        {modalState === 'idle' && (
          <div className="ulm-body">
            <div className="ulm-brand-icon">
              <DNAIcon width={40} height={40} />
            </div>
            <p className="ulm-subtitle">Connect your wallet to access the CloneX ecosystem</p>

            {/* Layout depends on available providers */}
            {hasInjectedWallet ? (
              <>
                {wallets.length > 0 ? (
                  /* One button per installed wallet, so the user chooses (e.g. Coinbase over OKX) */
                  <div className="ulm-wallets" role="list" aria-label="Choose a wallet">
                    {wallets.map((w) => (
                      <button
                        key={w.id}
                        role="listitem"
                        className="ulm-btn ulm-btn--secondary ulm-btn--wallet"
                        onClick={() => connectWallet(w)}
                      >
                        {w.icon ? <img src={w.icon} alt="" width={20} height={20} className="ulm-wallet-icon" /> : walletIcon}
                        <span>{w.name}</span>
                        {lastKey === walletKey(w) && <em className="ulm-wallet-last">Last used</em>}
                      </button>
                    ))}
                  </div>
                ) : (
                  <button className="ulm-btn ulm-btn--primary" onClick={() => connectWallet()}>
                    {walletIcon}
                    Connect Wallet
                  </button>
                )}
                {/* WalletConnect (if configured): phone wallets and any wallet not listed above */}
                {hasWalletConnect && (
                  <button className="ulm-btn ulm-btn--secondary" onClick={connectViaWalletConnect}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                      <path d="M5.636 18.364a9 9 0 010-12.728m12.728 0a9 9 0 010 12.728M8.464 15.536a5 5 0 010-7.072m7.072 0a5 5 0 010 7.072M11 12a1 1 0 112 0 1 1 0 01-2 0" />
                    </svg>
                    WalletConnect
                    {lastKey === 'walletconnect' && <em className="ulm-wallet-last">Last used</em>}
                  </button>
                )}
                <p className="ulm-hint">
                  {wallets.length > 1 ? 'Pick the wallet that holds your clones or your delegated vault' : 'MetaMask, Coinbase, Rabby, OKX or any browser wallet'}
                </p>
              </>
            ) : (
              <>
                {/* No injected wallet — WalletConnect is primary (if configured) */}
                {hasWalletConnect ? (
                  <>
                    <button className="ulm-btn ulm-btn--primary" onClick={connectViaWalletConnect}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                        <path d="M5.636 18.364a9 9 0 010-12.728m12.728 0a9 9 0 010 12.728M8.464 15.536a5 5 0 010-7.072m7.072 0a5 5 0 010 7.072M11 12a1 1 0 112 0 1 1 0 01-2 0" />
                      </svg>
                      WalletConnect
                    </button>
                    <p className="ulm-hint">Scan QR code with your mobile wallet</p>
                  </>
                ) : (
                  <p className="ulm-hint">No wallet detected</p>
                )}
                <a
                  href="https://metamask.io/download/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ulm-install-link"
                >
                  Install MetaMask &rarr;
                </a>
              </>
            )}
          </div>
        )}

        {/* ── CONNECT_WALLET STATE ── */}
        {modalState === 'connect_wallet' && (
          <div className="ulm-body">
            <div className="ulm-spinner-wrap">
              <span className="ulm-spinner" />
            </div>
            <p className="ulm-status-text">Connecting wallet...</p>
            <p className="ulm-hint">Approve the connection in your wallet</p>
            <button className="ulm-cancel-link" onClick={handleClose}>Cancel</button>
          </div>
        )}

        {/* ── AWAIT_SIGNATURE STATE ── */}
        {modalState === 'await_signature' && (
          <div className="ulm-body">
            <div className="ulm-spinner-wrap">
              <span className="ulm-spinner" />
            </div>
            <p className="ulm-status-text">Awaiting signature...</p>
            <p className="ulm-hint">
              Sign the authentication message in your wallet.
              {connectedAddress && (
                <span className="ulm-hint-address"> ({truncateAddress(connectedAddress)})</span>
              )}
            </p>
            <button className="ulm-cancel-link" onClick={handleClose}>Cancel</button>
          </div>
        )}

        {/* ── VERIFYING STATE ── */}
        {modalState === 'verifying' && (
          <div className="ulm-body">
            <div className="ulm-spinner-wrap">
              <span className="ulm-spinner" />
            </div>
            <p className="ulm-status-text">Verifying...</p>
            <p className="ulm-hint">Confirming your identity with the server</p>
            <button className="ulm-cancel-link" onClick={handleClose}>Cancel</button>
          </div>
        )}

        {/* ── CONNECTED STATE ── */}
        {modalState === 'connected' && wallet && (
          <div className="ulm-body ulm-body--connected">
            {/* Identity: PFP, name (or address), wallet, session time */}
            <div className="ulm-identity">
              <div className="ulm-avatar-wrap">
                {profile?.avatar ? (
                  <img src={profile.avatar} alt="" className="ulm-avatar" />
                ) : (
                  <span className="ulm-avatar ulm-avatar--placeholder" aria-hidden="true">
                    <DNAIcon width={22} height={22} />
                  </span>
                )}
              </div>
              <div className="ulm-identity__text">
                <p className="ulm-connected-name">
                  {profile?.displayName || truncateAddress(wallet)}
                </p>
                <p className="ulm-connected-wallet">{truncateAddress(wallet)}</p>
                {sessionTimestamp && (
                  <p className="ulm-session-ts">Session verified {sessionTimestamp}</p>
                )}
              </div>
            </div>

            {/* NFT Holdings — one box per collection, owned / delegated split */}
            {totalNfts > 0 && (
              <div className="ulm-holdings-compact">
                <p className="ulm-holdings-compact__total">
                  {totalNfts} NFTs Verified
                </p>
                <div className="ulm-holdings-grid">
                  {(['clonex', 'animus'] as const).map((col) => {
                    const total = collections[col] || 0;
                    if (total === 0) return null;
                    const owned = collectionsBreakdown?.owned?.[col] ?? total;
                    const delegated = collectionsBreakdown?.delegated?.[col] ?? 0;
                    const label = col === 'clonex' ? 'CloneX' : 'Animus';
                    return (
                      <div key={col} className="ulm-holding">
                        <span className="ulm-holding__label">{label}</span>
                        <span className="ulm-holding__count">{total}</span>
                        <span className="ulm-holdings-compact__line">
                          {owned} Owned{delegated > 0 ? ` \u00B7 ${delegated} Delegated` : ''}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Roles */}
            {roles.length > 0 && (
              <div className="ulm-role-badges">
                {roles.map((role) => (
                  <span key={role} className="ulm-role-badge">{role}</span>
                ))}
              </div>
            )}

            {/* Menu — gated behind NFT qualification */}
            <nav className="ulm-menu">
              {hasAccess ? (
                <>
                  <a href="https://gm.clonex.wtf/profile" className="ulm-menu-item">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                      <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
                      <circle cx="12" cy="7" r="4" />
                    </svg>
                    Profile
                  </a>
                  <a href="https://gm.clonex.wtf/collections" className="ulm-menu-item">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                      <rect x="3" y="3" width="7" height="7" />
                      <rect x="14" y="3" width="7" height="7" />
                      <rect x="14" y="14" width="7" height="7" />
                      <rect x="3" y="14" width="7" height="7" />
                    </svg>
                    My Collection
                  </a>
                  <a href="https://v2.clonex.wtf" className="ulm-menu-item">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                      <path d="M12 2l9 5v10l-9 5-9-5V7z" />
                      <path d="M12 22V12M21 7l-9 5-9-5" />
                    </svg>
                    Runtime
                  </a>
                  <a href="https://gm.clonex.wtf" className="ulm-menu-item">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                      <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
                      <polyline points="9 22 9 12 15 12 15 22" />
                    </svg>
                    Dashboard
                  </a>
                  {hasAdminAccess && (
                    <>
                      <div className="ulm-menu-divider" />
                      <a href="https://www.clonex.wtf/admin" className="ulm-menu-item ulm-menu-item--admin">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                          <path d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                        </svg>
                        Admin Portal
                      </a>
                    </>
                  )}
                </>
              ) : (
                <p className="ulm-no-access-hint">
                  Hold 1+ CloneX or Animus NFT to unlock features
                </p>
              )}
              <button className="ulm-menu-item ulm-menu-item--disconnect" onClick={handleDisconnect}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                  <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
                Disconnect
              </button>
            </nav>
          </div>
        )}

        {/* ── ERROR STATE ── */}
        {modalState === 'error' && errorInfo && (
          <div className="ulm-body">
            <div className="ulm-error-icon">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            </div>
            <p className="ulm-error-title">{errorInfo.title}</p>
            <p className="ulm-error-text">{errorInfo.message}</p>
            {errorInfo.showInstall && (
              <a
                href="https://metamask.io/download/"
                target="_blank"
                rel="noopener noreferrer"
                className="ulm-install-link"
              >
                Install MetaMask &rarr;
              </a>
            )}
            <div className="ulm-error-actions">
              <button className="ulm-btn ulm-btn--primary" onClick={handleRetry}>
                Retry
              </button>
              <button className="ulm-btn ulm-btn--secondary" onClick={handleClose}>
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
