/**
 * Dashboard — Summary of Profile + Collection
 * Shows a profile card, collection counts, and quick links.
 * Uses Lux design tokens throughout.
 */

import React, { useMemo } from 'react';
import { useGmAuth } from '../hooks/useGmAuth';
import { DNAIcon } from '../embed/assets/dnaIcon';
import { Link } from 'react-router-dom';

export const ProductionNFTDashboard: React.FC = () => {
  const {
    user: authUser,
    nftData,
    collections,
    isLoading,
    refreshSession,
  } = useGmAuth();

  // Compute derived data
  const dashData = useMemo(() => {
    if (!authUser) return null;

    const colls = nftData?.collections || collections || {};
    const breakdown = nftData?.breakdown;
    const totalNFTs = Object.values(colls).reduce((s, n) => s + n, 0);
    const hasAccess = (colls.clonex || 0) + (colls.animus || 0) > 0;
    const activeCollections = Object.entries(colls).filter(([, count]) => count > 0);
    const totalOwned = breakdown ? Object.values(breakdown.owned).reduce((s, n) => s + n, 0) : totalNFTs;
    const totalDelegated = breakdown ? Object.values(breakdown.delegated).reduce((s, n) => s + n, 0) : 0;
    const nfts = nftData?.nfts || [];

    return {
      wallet: authUser.walletAddress,
      displayName: authUser.displayName || `${authUser.walletAddress.slice(0, 6)}...${authUser.walletAddress.slice(-4)}`,
      avatarUrl: authUser.avatar?.url || null,
      hasAccess,
      totalNFTs,
      totalOwned,
      totalDelegated,
      activeCollections,
      colls,
      breakdown,
      nfts,
    };
  }, [authUser, nftData, collections]);

  if (!dashData) return null;

  const COLLECTION_LABELS: Record<string, string> = {
    clonex: 'CloneX',
    animus: 'Animus',
    animus_eggs: 'Animus Eggs',
    clonex_vials: 'CloneX Vials',
  };

  return (
    <div className="py-12 space-y-12">

      {/* ── Welcome Header ── */}
      <div className="text-center max-w-2xl mx-auto">
        <DNAIcon
          width={48}
          height={48}
          className="mx-auto mb-6"
          style={{ color: 'var(--accent, var(--lux-text))', opacity: 0.3 }}
        />
        <h2
          className="text-4xl md:text-5xl font-light tracking-tight mb-3"
          style={{ color: 'var(--lux-text)' }}
        >
          CloneX Connect
        </h2>
        <p className="text-sm" style={{ color: 'var(--lux-text-muted)' }}>
          YOUR VERIFIED NFT HOLDINGS
        </p>
      </div>

      {/* ── Profile Summary Card ── */}
      <div className="max-w-2xl mx-auto">
        <div
          className="rounded-2xl p-6 md:p-8"
          style={{
            background: 'var(--lux-surface)',
            border: '1px solid var(--lux-border)',
          }}
        >
          <div className="flex items-center gap-5">
            {/* Avatar */}
            <div
              className="w-16 h-16 rounded-full overflow-hidden shrink-0 flex items-center justify-center"
              style={{ border: '2px solid var(--lux-border)', background: 'var(--lux-surface)' }}
            >
              {dashData.avatarUrl ? (
                <img
                  src={dashData.avatarUrl}
                  alt=""
                  className="w-full h-full object-cover"
                  onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                />
              ) : (
                <DNAIcon width={28} height={28} style={{ color: 'var(--accent, #888)', opacity: 0.5 }} />
              )}
            </div>

            {/* Info */}
            <div className="min-w-0 flex-1">
              <h3
                className="text-lg font-semibold truncate"
                style={{ color: 'var(--lux-text)' }}
              >
                {dashData.displayName}
              </h3>
              <p
                className="text-xs font-mono truncate"
                style={{ color: 'var(--lux-text-muted)', opacity: 0.7 }}
              >
                {dashData.wallet}
              </p>
            </div>

            {/* Edit profile link */}
            <Link
              to="/profile"
              className="shrink-0 px-4 py-2 rounded-full text-xs font-semibold uppercase tracking-wider transition-all hover:brightness-110"
              style={{
                color: 'var(--accent-contrast, #fff)',
                background: 'var(--accent, #5DA3FF)',
              }}
            >
              Edit Profile
            </Link>
          </div>
        </div>
      </div>

      {/* ── Collection Counts Grid ── */}
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <h3
            className="text-sm font-semibold uppercase tracking-widest"
            style={{ color: 'var(--lux-text-muted)' }}
          >
            Holdings Overview
          </h3>
          <span
            className="text-xs"
            style={{ color: 'var(--lux-text-muted)', opacity: 0.6 }}
          >
            {dashData.totalNFTs} total
          </span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {/* CloneX — always show */}
          <CollectionCard
            label="CloneX"
            count={dashData.colls.clonex || 0}
            owned={dashData.breakdown?.owned?.clonex}
            delegated={dashData.breakdown?.delegated?.clonex}
          />
          {/* Animus — always show */}
          <CollectionCard
            label="Animus"
            count={dashData.colls.animus || 0}
            owned={dashData.breakdown?.owned?.animus}
            delegated={dashData.breakdown?.delegated?.animus}
          />
          {/* Animus Eggs — only if > 0 */}
          {(dashData.colls.animus_eggs || 0) > 0 && (
            <CollectionCard
              label="Animus Eggs"
              count={dashData.colls.animus_eggs}
              owned={dashData.breakdown?.owned?.animus_eggs}
              delegated={dashData.breakdown?.delegated?.animus_eggs}
            />
          )}
          {/* CloneX Vials — only if > 0 */}
          {(dashData.colls.clonex_vials || 0) > 0 && (
            <CollectionCard
              label="CloneX Vials"
              count={dashData.colls.clonex_vials}
              owned={dashData.breakdown?.owned?.clonex_vials}
              delegated={dashData.breakdown?.delegated?.clonex_vials}
            />
          )}
        </div>
      </div>

      {/* ── NFT Preview (first 6) ── */}
      {dashData.nfts.length > 0 && (
        <div className="max-w-5xl mx-auto">
          <div style={{ height: '1px', background: 'var(--lux-border)', marginBottom: '2rem' }} />

          <div className="flex items-center justify-between mb-6">
            <h3
              className="text-sm font-semibold uppercase tracking-widest"
              style={{ color: 'var(--lux-text-muted)' }}
            >
              Recent NFTs
              <span className="ml-2 text-xs font-normal opacity-60">{dashData.nfts.length}</span>
            </h3>
            <Link
              to="/collections"
              className="text-xs font-semibold uppercase tracking-wider transition-colors hover:opacity-80"
              style={{ color: 'var(--accent, #5DA3FF)' }}
            >
              View All →
            </Link>
          </div>

          <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
            {dashData.nfts.slice(0, 6).map((nft) => (
              <div key={`${nft.contract}-${nft.tokenId}`} className="group">
                <div
                  className="aspect-square rounded-xl overflow-hidden mb-2 transition-all duration-200 group-hover:shadow-md"
                  style={{ border: '1px solid var(--lux-border)', background: 'var(--lux-surface)' }}
                >
                  {nft.image ? (
                    <img
                      src={nft.image}
                      alt={nft.name || `#${nft.tokenId}`}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      loading="lazy"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <DNAIcon width={24} height={24} style={{ color: 'var(--lux-text-muted)', opacity: 0.15 }} />
                    </div>
                  )}
                </div>
                <p
                  className="text-[10px] font-medium truncate"
                  style={{ color: 'var(--lux-text-muted)' }}
                >
                  {nft.name || `${COLLECTION_LABELS[nft.collection] || nft.collection} #${nft.tokenId}`}
                </p>
              </div>
            ))}
          </div>

          {dashData.nfts.length > 6 && (
            <div className="text-center mt-4">
              <Link
                to="/collections"
                className="inline-block px-5 py-2 rounded-full text-xs font-semibold uppercase tracking-wider transition-all"
                style={{
                  color: 'var(--lux-text-muted)',
                  border: '1px solid var(--lux-border)',
                  background: 'var(--lux-surface)',
                }}
              >
                + {dashData.nfts.length - 6} more
              </Link>
            </div>
          )}
        </div>
      )}

      {/* ── Ecosystem Apps ── */}
      <div className="max-w-3xl mx-auto">
        <div style={{ height: '1px', background: 'var(--lux-border)', marginBottom: '2rem' }} />
        <h3
          className="text-sm font-semibold uppercase tracking-widest mb-6"
          style={{ color: 'var(--lux-text-muted)' }}
        >
          ECOSYSTEM APPS
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <AppCard
            title="GM Portal"
            description="Check in daily, earn GM points"
            href="https://gm.clonex.wtf"
          />
          <AppCard
            title="CloneX Market"
            description="Browse and trade CloneX NFTs"
            href="https://www.clonex.wtf/market"
          />
          <AppCard
            title="Community"
            description="Join the CloneX community"
            href="https://discord.gg/clonex"
          />
        </div>
      </div>

      {/* ── Session Footer ── */}
      <div className="max-w-3xl mx-auto pt-4" style={{ borderTop: '1px solid var(--lux-border)' }}>
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-mono" style={{ color: 'var(--lux-text-muted)', opacity: 0.5 }}>
            {dashData.wallet.slice(0, 6)}...{dashData.wallet.slice(-4)} · Authenticated
          </p>
          <button
            onClick={() => refreshSession()}
            disabled={isLoading}
            className="text-[10px] font-semibold uppercase tracking-wider transition-colors"
            style={{ color: 'var(--lux-text-muted)', opacity: isLoading ? 0.3 : 0.6 }}
          >
            {isLoading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ── Collection Count Card ── */
const CollectionCard: React.FC<{
  label: string;
  count: number;
  owned?: number;
  delegated?: number;
}> = ({ label, count, owned, delegated }) => (
  <div
    className="rounded-xl p-4 text-center transition-all hover:shadow-sm"
    style={{
      background: 'var(--lux-surface)',
      border: '1px solid var(--lux-border)',
    }}
  >
    <p
      className="text-4xl font-light tracking-tight mb-1"
      style={{ color: 'var(--lux-text)' }}
    >
      {count}
    </p>
    <p
      className="text-[10px] font-semibold uppercase tracking-widest mb-1"
      style={{ color: 'var(--lux-text-muted)' }}
    >
      {label}
    </p>
    {owned !== undefined && delegated !== undefined && (
      <p
        className="text-[10px]"
        style={{ color: 'var(--lux-text-muted)', opacity: 0.6 }}
      >
        {owned} owned · {delegated} delegated
      </p>
    )}
  </div>
);

/* ── Ecosystem App Card ── */
const AppCard: React.FC<{
  title: string;
  description: string;
  href: string;
}> = ({ title, description, href }) => (
  <a
    href={href}
    target={href.startsWith('http') ? '_blank' : undefined}
    rel={href.startsWith('http') ? 'noopener noreferrer' : undefined}
    className="block rounded-xl p-5 transition-all hover:shadow-sm group"
    style={{
      background: 'var(--lux-surface)',
      border: '1px solid var(--lux-border)',
    }}
  >
    <h4
      className="text-sm font-semibold mb-1 group-hover:opacity-80 transition-opacity"
      style={{ color: 'var(--lux-text)' }}
    >
      {title}
    </h4>
    <p className="text-xs" style={{ color: 'var(--lux-text-muted)' }}>
      {description}
    </p>
  </a>
);

export default ProductionNFTDashboard;
