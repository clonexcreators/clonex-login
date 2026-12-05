// CloneX Universal Login — Wallet Provider Detection
// Supports injected wallets (MetaMask, Rabby, etc.) and WalletConnect v2.
// Source of truth: gm-login (do NOT edit in consumer apps)
//
// Injected selection priority:
//   1. If window.ethereum.providers exists (multi-provider), prefer MetaMask
//   2. Else if window.ethereum.isMetaMask, use window.ethereum
//   3. Else use window.ethereum as-is (Rabby, Coinbase, etc.)
//   4. If no provider, return null
//
// Wallet choice (Dec 2026): browsers with several extensions (OKX, Coinbase, MetaMask, Rabby, Phantom…)
// all fight over window.ethereum, so "the injected wallet" is whichever loaded last. discoverWallets()
// uses EIP-6963, where every extension announces itself, so the modal can list each one by name.
//
// WalletConnect v2:
//   - Lazy-loaded via dynamic import() — zero bundle cost when unused
//   - projectId comes from consuming app's env config, never hardcoded
//   - Returns same ProviderResult shape as injected flow

import type { EthereumProvider, WalletConnectConfig } from './types';

export type ProviderResult =
  | { provider: EthereumProvider; name: string }
  | { provider: null; name: null; error: 'no_provider' | 'walletconnect_failed' };

/**
 * Detect and return the best available injected Ethereum provider.
 * Never throws — always returns a result object.
 */
export function getInjectedProvider(): ProviderResult {
  if (typeof window === 'undefined' || !window.ethereum) {
    return { provider: null, name: null, error: 'no_provider' };
  }

  const ethereum = window.ethereum as EthereumProvider & {
    providers?: EthereumProvider[];
  };

  // Multi-provider environment (e.g. Brave with both Phantom + MetaMask)
  if (Array.isArray(ethereum.providers) && ethereum.providers.length > 0) {
    // Prefer MetaMask
    const metaMask = ethereum.providers.find(
      (p) => (p as EthereumProvider & { isMetaMask?: boolean }).isMetaMask === true,
    );
    if (metaMask) {
      return { provider: metaMask, name: 'MetaMask' };
    }
    // Fall back to first available
    return { provider: ethereum.providers[0], name: 'Injected Wallet' };
  }

  // Single provider — check if it's MetaMask
  if (ethereum.isMetaMask) {
    return { provider: ethereum, name: 'MetaMask' };
  }

  // Generic injected provider (Rabby, Coinbase Wallet, etc.)
  return { provider: ethereum, name: 'Injected Wallet' };
}

/** One installed browser wallet, as the modal lists it. */
export interface WalletOption {
  /** EIP-6963 uuid, or 'legacy-N' for wallets found only through window.ethereum */
  id: string;
  name: string;
  /** data: URI icon from the wallet itself (EIP-6963), if any */
  icon?: string;
  /** reverse-DNS id, e.g. com.coinbase.wallet, com.okex.wallet */
  rdns?: string;
  provider: EthereumProvider;
}

interface Eip6963Detail {
  info: { uuid: string; name: string; icon: string; rdns: string };
  provider: EthereumProvider;
}

const announced = new Map<string, WalletOption>();
let listening = false;

function listenForWallets() {
  if (listening || typeof window === 'undefined') return;
  listening = true;
  window.addEventListener('eip6963:announceProvider', (event: Event) => {
    const detail = (event as CustomEvent<Eip6963Detail>).detail;
    if (!detail?.info?.uuid || !detail.provider) return;
    const key = detail.info.rdns || detail.info.uuid;
    announced.set(key, {
      id: detail.info.uuid,
      name: detail.info.name || 'Browser wallet',
      icon: typeof detail.info.icon === 'string' && detail.info.icon.startsWith('data:image/') ? detail.info.icon : undefined,
      rdns: detail.info.rdns,
      provider: detail.provider,
    });
  });
}

function legacyName(p: Record<string, unknown>): string {
  if (p.isCoinbaseWallet) return 'Coinbase Wallet';
  if (p.isOkxWallet || p.isOKExWallet) return 'OKX Wallet';
  if (p.isRabby) return 'Rabby';
  if (p.isPhantom) return 'Phantom';
  if (p.isBraveWallet) return 'Brave Wallet';
  if (p.isTrust || p.isTrustWallet) return 'Trust Wallet';
  if (p.isMetaMask) return 'MetaMask';
  return 'Browser wallet';
}

/**
 * Every browser wallet the user has installed. Asks wallets to announce themselves (EIP-6963) and waits
 * briefly for answers; wallets that don't support EIP-6963 are picked up from window.ethereum(.providers).
 * Makes no wallet requests (no eth_ calls), so it is safe to run when the modal opens.
 */
export async function discoverWallets(waitMs = 250): Promise<WalletOption[]> {
  if (typeof window === 'undefined') return [];
  listenForWallets();
  window.dispatchEvent(new Event('eip6963:requestProvider'));
  await new Promise((r) => setTimeout(r, waitMs));

  const list = Array.from(announced.values());
  const known = new Set(list.map((w) => w.provider));
  const eth = window.ethereum as (EthereumProvider & { providers?: EthereumProvider[] }) | undefined;
  const legacy = eth ? (Array.isArray(eth.providers) && eth.providers.length ? eth.providers : [eth]) : [];
  legacy.forEach((p, i) => {
    if (known.has(p)) return;
    const name = legacyName(p as unknown as Record<string, unknown>);
    if (list.some((w) => w.name === name)) return;
    list.push({ id: `legacy-${i}`, name, provider: p });
  });
  const last = getLastWalletKey();
  return list.sort((a, b) => {
    const la = last && walletKey(a) === last ? 0 : 1;
    const lb = last && walletKey(b) === last ? 0 : 1;
    return la - lb || a.name.localeCompare(b.name);
  });
}

/** Stable key for a wallet across visits (rdns when the wallet gives one; the EIP-6963 uuid changes per page load). */
export const walletKey = (w: Pick<WalletOption, 'rdns' | 'name'>) => w.rdns || `name:${w.name}`;
const LAST_WALLET_KEY = 'clonex:lastWallet';

/** The wallet this browser last signed in with (only its id, e.g. com.coinbase.wallet — no address). */
export function getLastWalletKey(): string | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage.getItem(LAST_WALLET_KEY); } catch { return null; }
}
export function rememberLastWallet(w: Pick<WalletOption, 'rdns' | 'name'> | 'walletconnect') {
  try { localStorage.setItem(LAST_WALLET_KEY, w === 'walletconnect' ? 'walletconnect' : walletKey(w)); } catch { /* private mode */ }
}

/**
 * Lazily initialize a WalletConnect v2 provider.
 * Uses dynamic import() so the WalletConnect SDK is never loaded for users
 * with injected wallets. The projectId is passed by the consuming app — never hardcoded.
 *
 * Returns the same ProviderResult shape as getInjectedProvider().
 */
export async function getWalletConnectProvider(
  config: WalletConnectConfig,
): Promise<ProviderResult> {
  try {
    const { EthereumProvider: WCProvider } = await import(
      '@walletconnect/ethereum-provider'
    );

    const chainIds = config.chains ?? [1]; // default: Ethereum mainnet

    const wcProvider = await WCProvider.init({
      projectId: config.projectId,
      optionalChains: chainIds as [number, ...number[]],
      showQrModal: true,
      // Optional: metadata for the WalletConnect modal
      metadata: {
        name: 'CloneX',
        description: 'CloneX.wtf Ecosystem',
        url: 'https://www.clonex.wtf',
        icons: ['https://www.clonex.wtf/favicon.ico'],
      },
    });

    // Wrap as our EthereumProvider interface
    // Cast event strings since WC provider uses typed Event enum internally
    // Since @walletconnect/ethereum-provider 2.2x, request() throws "Please call connect() before request()"
    // until a session exists. enable() opens the QR / wallet list, connects, then returns the accounts.
    const provider: EthereumProvider = {
      request: (args) =>
        args.method === 'eth_requestAccounts' && !wcProvider.session
          ? wcProvider.enable()
          : wcProvider.request(args),
      on: (event, handler) => wcProvider.on(event as never, handler as never),
      removeListener: (event, handler) => wcProvider.removeListener(event as never, handler as never),
      disconnect: () => wcProvider.disconnect(),
    };

    return { provider, name: 'WalletConnect' };
  } catch (err) {
    if (typeof console !== 'undefined') {
      console.warn('[provider] WalletConnect init failed:', err);
    }
    return { provider: null, name: null, error: 'walletconnect_failed' };
  }
}
