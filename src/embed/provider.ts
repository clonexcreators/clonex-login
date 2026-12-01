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
    const provider: EthereumProvider = {
      request: (args) => wcProvider.request(args),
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
