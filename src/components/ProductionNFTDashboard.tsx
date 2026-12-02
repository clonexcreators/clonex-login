/**
 * Account home — gm.clonex.wtf
 * The signed-in landing: identity, holdings, a strip of the holder's clones
 * and the ecosystem apps they can open next. Runs on the ink stage
 * (theme/gm-stage.css) using the shared --gma-* account tokens.
 * Data comes from useGmAuth only; no new API calls.
 */

import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useGmAuth } from '../hooks/useGmAuth';
import { DNAIcon } from '../embed/assets/dnaIcon';
import { runtimeUrl, opensInRuntime } from '../utils/runtime';

const COLLECTION_LABELS: Record<string, string> = {
  clonex: 'CloneX',
  animus: 'Animus',
  animus_eggs: 'Animus Eggs',
  clonex_vials: 'CloneX Vials',
};

// Public ecosystem entry points. Same list and copy as the website's
// lib/ecosystem/destinations.ts (checked reachable 2026-12-01).
const ECOSYSTEM_APPS = [
  {
    kicker: 'Storymode V2',
    name: 'Runtime',
    href: 'https://v2.clonex.wtf',
    description: 'Assemble your clone in 3D. Dress it in the Locker, light it in the Studio, record a take in Creator Studio.',
    cta: 'Enter Runtime',
  },
  {
    kicker: 'General Register Office',
    name: 'GRO',
    href: 'https://gro.clonex.wtf',
    description: 'Look up any CloneX, Animus or wearable in the registry, with traits and artwork.',
    cta: 'Open the registry',
  },
  {
    kicker: 'Legacy files',
    name: 'Storymode V1',
    href: 'https://storymode.clonex.wtf',
    description: 'The original Storymode. Download your V1 character files.',
    cta: 'Download V1 files',
  },
  {
    kicker: 'Desktop · in development',
    name: 'CloneOS',
    href: 'https://github.com/clonexcreators/CloneOS-Desktop',
    description: 'A voice-first desktop experience for CloneX avatars on Windows and macOS.',
    cta: 'View on GitHub',
  },
];

const truncate = (addr: string) => `${addr.slice(0, 6)}…${addr.slice(-4)}`;

export const ProductionNFTDashboard: React.FC = () => {
  const { user: authUser, nftData, collections, isLoading, refreshSession } = useGmAuth();

  const dash = useMemo(() => {
    if (!authUser) return null;
    const colls = nftData?.collections || collections || {};
    const breakdown = nftData?.breakdown;
    const totalNFTs = Object.values(colls).reduce((s, n) => s + n, 0);
    const nfts = nftData?.nfts || [];
    // Always show CloneX + Animus; other collections only when held.
    const slugs = ['clonex', 'animus', 'animus_eggs', 'clonex_vials'].filter(
      (slug) => slug === 'clonex' || slug === 'animus' || (colls[slug] || 0) > 0,
    );
    return {
      wallet: authUser.walletAddress,
      displayName: authUser.displayName || truncate(authUser.walletAddress),
      hasName: Boolean(authUser.displayName),
      avatarUrl: authUser.avatar?.url || null,
      totalNFTs,
      colls,
      breakdown,
      nfts,
      slugs,
      // Runtime opens CloneX only: lead with the first CloneX the wallet holds
      runtimeClone: nfts.find((n) => opensInRuntime(n)) || null,
    };
  }, [authUser, nftData, collections]);

  if (!dash) return null;

  return (
    <div className="gm-home">
      {/* ── Identity ── */}
      <section className="gma-panel gm-identity" aria-label="Your identity">
        <div className="gm-identity__avatar">
          {dash.avatarUrl ? (
            <img
              src={dash.avatarUrl}
              alt=""
              className="w-full h-full object-cover"
              onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
            />
          ) : (
            <DNAIcon width={32} height={32} />
          )}
        </div>
        <div className="min-w-0">
          <span className="gma-caption">GM · Signed in</span>
          <h1 className="gm-identity__name">{dash.displayName}</h1>
          <p className="gm-identity__wallet">{dash.hasName ? truncate(dash.wallet) : dash.wallet}</p>
        </div>
        <div className="gm-identity__actions">
          {dash.runtimeClone ? (
            <>
              <a
                href={runtimeUrl(dash.runtimeClone.tokenId)}
                target="_blank"
                rel="noopener noreferrer"
                className="gma-btn gma-btn--primary"
              >
                Open in Runtime
              </a>
              <Link to="/collections" className="gma-btn">My collection</Link>
            </>
          ) : (
            <Link to="/collections" className="gma-btn gma-btn--primary">My collection</Link>
          )}
          <Link to="/profile" className="gma-btn">Edit profile</Link>
        </div>
      </section>

      {/* ── Holdings ── */}
      <section aria-labelledby="gm-holdings-h">
        <div className="gm-section__head">
          <h2 id="gm-holdings-h" className="gma-caption">Holdings · {dash.totalNFTs} total</h2>
        </div>
        <div className="gm-holdings">
          {dash.slugs.map((slug) => {
            const count = dash.colls[slug] || 0;
            const owned = dash.breakdown?.owned?.[slug] ?? count;
            const delegated = dash.breakdown?.delegated?.[slug] ?? 0;
            const body = (
              <>
                <span className="gma-caption">{COLLECTION_LABELS[slug]}</span>
                <span className="gm-holding__count">{count}</span>
                <span className="gm-holding__split">
                  <b>{owned}</b> owned{delegated > 0 ? ` · ${delegated} delegated` : ''}
                </span>
              </>
            );
            return count > 0 ? (
              <Link key={slug} to={`/collections?c=${slug}`} className="gma-trait gm-holding">
                {body}
              </Link>
            ) : (
              <div key={slug} className="gma-trait gm-holding" style={{ opacity: 0.55 }}>
                {body}
              </div>
            );
          })}
        </div>
      </section>

      {/* ── Your clones ── */}
      <section aria-labelledby="gm-clones-h">
        <div className="gm-section__head">
          <h2 id="gm-clones-h" className="gma-caption">Your characters · {dash.nfts.length} · CloneX open in Runtime</h2>
          {dash.nfts.length > 0 && (
            <Link to="/collections" className="gm-section__link">View all</Link>
          )}
        </div>
        {dash.nfts.length > 0 ? (
          <div className="gm-strip">
            {dash.nfts.slice(0, 6).map((nft) => {
              const label = nft.name || `${COLLECTION_LABELS[nft.collection] || nft.collection} #${nft.tokenId}`;
              const inRuntime = opensInRuntime(nft);
              const body = (
                <>
                  <div className="gm-clone__frame">
                    {nft.image ? (
                      <img src={nft.image} alt={label} loading="lazy" />
                    ) : (
                      <DNAIcon width={24} height={24} />
                    )}
                    {inRuntime && <span className="gm-clone__go">Runtime ↗</span>}
                  </div>
                  <p className="gm-clone__label">
                    {nft.ownership === 'owned' ? <i>● </i> : null}
                    {label}
                  </p>
                </>
              );
              // CloneX open straight into Runtime; Animus open in the collection view.
              return inRuntime ? (
                <a
                  key={`${nft.contract}-${nft.tokenId}`}
                  href={runtimeUrl(nft.tokenId)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="gm-clone"
                  aria-label={`Open ${label} in Runtime`}
                >
                  {body}
                </a>
              ) : (
                <Link
                  key={`${nft.contract}-${nft.tokenId}`}
                  to={`/collections?id=${encodeURIComponent(`${nft.contract}-${nft.tokenId}`)}`}
                  className="gm-clone"
                >
                  {body}
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="gma-panel gm-empty">
            <span>No CloneX or Animus found for this wallet or its delegated vaults yet.</span>
            <button type="button" className="gma-btn" onClick={() => refreshSession()} disabled={isLoading}>
              {isLoading ? 'Checking…' : 'Check again'}
            </button>
          </div>
        )}
      </section>

      {/* ── Ecosystem ── */}
      <section aria-labelledby="gm-apps-h">
        <div className="gm-section__head">
          <h2 id="gm-apps-h" className="gma-caption">Take your clone into</h2>
        </div>
        <div className="gm-apps">
          {ECOSYSTEM_APPS.map((app) => (
            <a
              key={app.name}
              href={app.href}
              target="_blank"
              rel="noopener noreferrer"
              className="gma-panel gm-app"
            >
              <span className="gma-caption">{app.kicker}</span>
              <span className="gm-app__name">{app.name}</span>
              <span className="gm-app__desc">{app.description}</span>
              <span className="gm-app__cta">{app.cta}</span>
            </a>
          ))}
        </div>
      </section>

      {/* ── Session ── */}
      <footer className="gm-footnote">
        <span>{truncate(dash.wallet)} · Session active</span>
        <button type="button" onClick={() => refreshSession()} disabled={isLoading}>
          {isLoading ? 'Refreshing…' : 'Refresh holdings'}
        </button>
      </footer>
    </div>
  );
};

export default ProductionNFTDashboard;
