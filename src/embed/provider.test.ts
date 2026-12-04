// Wallet choice at sign-in (Dec 2026): every installed wallet is offered, not just the one that owns window.ethereum.
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { discoverWallets, getWalletConnectProvider, rememberLastWallet } from './provider';

const fake = (flags: Record<string, unknown> = {}) => ({ request: vi.fn(), ...flags });

function announce(name: string, rdns: string, provider: unknown) {
  window.addEventListener('eip6963:requestProvider', () => {
    window.dispatchEvent(new CustomEvent('eip6963:announceProvider', {
      detail: { info: { uuid: `uuid-${rdns}`, name, icon: 'data:image/svg+xml;base64,PHN2Zy8+', rdns }, provider },
    }));
  });
}

describe('discoverWallets', () => {
  beforeEach(() => { (window as { ethereum?: unknown }).ethereum = undefined; });

  it('lists every wallet that announces itself, even when OKX owns window.ethereum', async () => {
    const okx = fake({ isOkxWallet: true, isMetaMask: true });
    const coinbase = fake({ isCoinbaseWallet: true });
    (window as { ethereum?: unknown }).ethereum = okx;
    announce('OKX Wallet', 'com.okex.wallet', okx);
    announce('Coinbase Wallet', 'com.coinbase.wallet', coinbase);
    const list = await discoverWallets(20);
    expect(list.map((w) => w.name)).toEqual(['Coinbase Wallet', 'OKX Wallet']);
    expect(list.find((w) => w.name === 'Coinbase Wallet')?.provider).toBe(coinbase);
  });

  it('puts the wallet used last time first', async () => {
    rememberLastWallet({ rdns: 'com.okex.wallet', name: 'OKX Wallet' });
    const list = await discoverWallets(20);
    expect(list[0].name).toBe('OKX Wallet');
    rememberLastWallet({ rdns: 'com.coinbase.wallet', name: 'Coinbase Wallet' });
    expect((await discoverWallets(20))[0].name).toBe('Coinbase Wallet');
    localStorage.clear();
  });

  it('falls back to window.ethereum.providers for wallets without EIP-6963', async () => {
    const rabby = fake({ isRabby: true });
    const brave = fake({ isBraveWallet: true });
    (window as { ethereum?: unknown }).ethereum = { ...fake(), providers: [rabby, brave] };
    const names = (await discoverWallets(20)).map((w) => w.name);
    expect(names).toContain('Rabby');
    expect(names).toContain('Brave Wallet');
  });
});

describe('getWalletConnectProvider', () => {
  it('connects (opens the wallet list) before asking for accounts', async () => {
    const enable = vi.fn(async () => ['0xabc']);
    const request = vi.fn(async () => { throw new Error('Please call connect() before request()'); });
    vi.doMock('@walletconnect/ethereum-provider', () => ({
      EthereumProvider: { init: async () => ({ session: undefined, enable, request, on: vi.fn(), removeListener: vi.fn(), disconnect: vi.fn() }) },
    }));
    const { provider } = await getWalletConnectProvider({ projectId: 'test' });
    await expect(provider!.request({ method: 'eth_requestAccounts' })).resolves.toEqual(['0xabc']);
    expect(enable).toHaveBeenCalledOnce();
    expect(request).not.toHaveBeenCalled();
  });
});
