/**
 * My Collection Page — CloneX.wtf Luxury Character Browser
 * Premium editorial character showroom with full-bleed hero,
 * refined metadata panel, trait display, and bottom carousel.
 *
 * Version: 7.0.0 — Clean hero (no gradient/box), consistent image size, opaque thumbnails
 */

import React, { useState, useMemo, useRef, useCallback, useEffect, lazy, Suspense } from 'react';
import { useGmAuth } from '../hooks/useGmAuth';
import { DNAIcon } from '../embed/assets/dnaIcon';
import type { NFTItem } from '../embed/types';

/* ── Types ── */

type FilterType = 'all' | 'clonex' | 'animus' | 'animus_eggs' | 'clonex_vials';
type OwnershipFilter = 'all' | 'owned' | 'delegated';

interface NormalizedTrait {
  label: string;
  value: string;
  rarity?: string;
}

interface NormalizedItem {
  id: string;
  tokenId: string;
  name: string;
  collection: string;
  collectionLabel: string;
  ownership: 'owned' | 'delegated';
  image: string | null;
  imageFull: string | null;
  traits: NormalizedTrait[];
  dnaType?: string;
  description?: string;
  contract: string;
  raw: NFTItem;
}

/* ── Constants ── */

const CharacterProfileEditor = lazy(() => import('./CharacterProfileEditor'));

const COLLECTION_LABELS: Record<string, string> = {
  clonex: 'CloneX',
  animus: 'Animus',
  animus_eggs: 'Animus Eggs',
  clonex_vials: 'CloneX Vials',
};

const CLONEX_TRAIT_ORDER = ['DNA', 'Type', 'Hair', 'Eyewear', 'Mouth', 'Clothing', 'Top', 'Back', 'Accessories', 'Helmet', 'Jewelry', 'Eye Color'];
const ANIMUS_TRAIT_ORDER = ['Species', 'Type', 'Element', 'Apparel', 'Aura', 'Eyes', 'Gear', 'Head', 'Body', 'Exoskeleton'];

/* ── Skip non-visual / system traits ── */
const SKIP_TRAITS = new Set([
  'ecosystem', 'login privileges', 'artefact', 'incubation status',
  'reveal status', 'mod', 'vial', 'forging status', 'ghost forging status',
  'token id', 'tokenid', 'name', 'image',
]);

/* ── camelCase → Display Label ── */
function camelToLabel(key: string): string {
  return key
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase());
}

/* ── DNA Lore Descriptions ── */
const DNA_LORE: Record<string, string> = {
  human: 'The Humans are the most common CloneX DNA type. Versatile and adaptive, they represent the everyday individuals who have been transformed through the cloning process into something new.',
  robot: 'The Robots are mechanical beings built with advanced technology. Forged from circuits and steel, they possess computational minds and synthetic bodies engineered for precision.',
  demon: 'The Demons are entities born from darkness and chaos. They wield infernal power and possess an otherworldly presence that strikes fear into those who cross their path.',
  angel: 'The Angels are celestial beings of light and grace. Radiating divine energy, they carry an ethereal beauty and a calm authority that transcends the physical realm.',
  reptile: 'The Reptiles are cold-blooded creatures of ancient lineage. Scaled and sharp-eyed, they carry the primal instincts and resilience of their evolutionary ancestors.',
  undead: 'The Undead are beings who have transcended death through supernatural means. They possess abilities such as immortality, enhanced strength, and sometimes dark magic.',
  murakami: 'The Murakami clones are a special collaboration with artist Takashi Murakami. They feature his iconic artistic style, blending contemporary Japanese pop culture with fine art.',
  murakamidrip: 'The Murakami Drip clones are a rare variant featuring Takashi Murakami\'s distinctive drip aesthetic. They represent the fusion of streetwear culture and fine art.',
};

/* ── Get DNA lore for an item ── */
function getDnaLore(item: NormalizedItem): string | null {
  if (item.collection !== 'clonex' || !item.dnaType) return null;
  return DNA_LORE[item.dnaType] || null;
}

/* ── Generate editorial description from traits (fallback when no DNA lore) ── */
function generateDescription(item: NormalizedItem): string {
  const isCloneX = item.collection === 'clonex';
  const traits = item.traits;

  // For CloneX, prefer DNA lore
  if (isCloneX) {
    const lore = getDnaLore(item);
    if (lore) return lore;

    const dna = traits.find(t => t.label.toLowerCase() === 'dna')?.value;
    const type = traits.find(t => t.label.toLowerCase() === 'type')?.value;
    if (dna) return `A ${dna} DNA clone from the CloneX collection.`;
    if (type) return `A ${type} type clone from the CloneX collection.`;
    return `Clone #${item.tokenId} from the CloneX collection.`;
  }

  // Animus
  const species = traits.find(t => t.label.toLowerCase() === 'species')?.value;
  const element = traits.find(t => t.label.toLowerCase() === 'element')?.value;
  const type = traits.find(t => t.label.toLowerCase() === 'type')?.value;

  const parts: string[] = [];
  if (species) parts.push(species);
  if (type) parts.push(`${type} class`);
  if (element) parts.push(`${element} element`);

  if (parts.length > 0) {
    return `${parts.join(' · ')} Animus character.`;
  }
  return `Animus #${item.tokenId} from the Animus collection.`;
}

/* ── Normalize NFT → NormalizedItem ── */

function normalizeItem(nft: NFTItem): NormalizedItem {
  const collectionLabel = COLLECTION_LABELS[nft.collection] || nft.collection;
  const isCloneX = nft.collection === 'clonex';
  const name = nft.name || `${collectionLabel} #${nft.tokenId}`;

  const traits: NormalizedTrait[] = [];
  let dnaType: string | undefined;

  // Unwrap traits — handles flat object, nested {name, image, traits}, or deeply nested
  let traitsSource: Record<string, unknown> | null = null;
  if (nft.traits && typeof nft.traits === 'object') {
    const t = nft.traits as Record<string, unknown>;
    // Nested metadata wrapper: { name, image, traits: {...} }
    if ('traits' in t && t.traits && typeof t.traits === 'object') {
      traitsSource = t.traits as Record<string, unknown>;
    } else if ('name' in t && 'image' in t) {
      // Metadata wrapper without inner traits — skip name/image fields
      const copy = { ...t };
      delete copy.name;
      delete copy.image;
      delete copy.imageFull;
      if (Object.keys(copy).length > 0) {
        traitsSource = copy;
      }
    } else {
      traitsSource = t;
    }
  }

  if (traitsSource && typeof traitsSource === 'object') {
    for (const [key, value] of Object.entries(traitsSource)) {
      if (value === null || value === undefined || value === '' || value === 'None') continue;
      if (typeof value === 'object') continue; // skip nested objects

      const label = camelToLabel(key);
      const strVal = String(value);

      if (SKIP_TRAITS.has(label.toLowerCase())) continue;

      // Extract DNA type for CloneX
      if (isCloneX && (key.toLowerCase() === 'dna' || key.toLowerCase() === 'dnatype' || label.toLowerCase() === 'dna')) {
        dnaType = strVal.toLowerCase().replace(/[^a-z]/g, '');
      }

      traits.push({ label, value: strVal });
    }
  }

  // Sort traits by known order
  const order = isCloneX ? CLONEX_TRAIT_ORDER : ANIMUS_TRAIT_ORDER;
  traits.sort((a, b) => {
    const ai = order.findIndex(o => a.label.toLowerCase().includes(o.toLowerCase()));
    const bi = order.findIndex(o => b.label.toLowerCase().includes(o.toLowerCase()));
    if (ai === -1 && bi === -1) return 0;
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  });

  const normalized: NormalizedItem = {
    id: `${nft.contract}-${nft.tokenId}`,
    tokenId: nft.tokenId,
    name,
    collection: nft.collection,
    collectionLabel,
    ownership: nft.ownership,
    image: nft.image,
    imageFull: nft.imageFull || null,
    traits,
    dnaType,
    contract: nft.contract,
    raw: nft,
  };

  normalized.description = generateDescription(normalized);
  return normalized;
}

/* ══════════════════════════════════════════════════════════
   SUB-COMPONENTS
   ══════════════════════════════════════════════════════════ */

/* ── Collection Filters (refined, minimal) ── */
const CollectionFilters: React.FC<{
  collectionFilter: FilterType;
  ownershipFilter: OwnershipFilter;
  onCollectionChange: (f: FilterType) => void;
  onOwnershipChange: (f: OwnershipFilter) => void;
  collections: Record<string, number>;
  totalOwned: number;
  totalDelegated: number;
  totalNfts: number;
  availableCollections: string[];
}> = ({
  collectionFilter, ownershipFilter,
  onCollectionChange, onOwnershipChange,
  collections, totalOwned, totalDelegated, totalNfts, availableCollections,
}) => (
  <div className="flex flex-wrap items-center gap-1">
    <FilterTab label="All" active={collectionFilter === 'all'} onClick={() => onCollectionChange('all')} count={totalNfts} />
    {availableCollections.map(slug => (
      <FilterTab
        key={slug}
        label={COLLECTION_LABELS[slug] || slug}
        active={collectionFilter === slug}
        onClick={() => onCollectionChange(slug as FilterType)}
        count={collections[slug] || 0}
      />
    ))}
    {totalDelegated > 0 && (
      <>
        <span className="mx-2 text-[10px]" style={{ color: 'var(--lux-text-muted)', opacity: 0.3 }}>|</span>
        <FilterTab label="Owned" active={ownershipFilter === 'owned'} onClick={() => onOwnershipChange(ownershipFilter === 'owned' ? 'all' : 'owned')} count={totalOwned} />
        <FilterTab label="Delegated" active={ownershipFilter === 'delegated'} onClick={() => onOwnershipChange(ownershipFilter === 'delegated' ? 'all' : 'delegated')} count={totalDelegated} />
      </>
    )}
  </div>
);

/* ── Filter Tab (typographic, not pill) ── */
const FilterTab: React.FC<{
  label: string;
  active: boolean;
  onClick: () => void;
  count?: number;
}> = ({ label, active, onClick, count }) => (
  <button
    onClick={onClick}
    className="px-2.5 py-1 text-[11px] font-medium uppercase tracking-wider transition-all"
    style={{
      color: active ? 'var(--lux-text, #1a1a1a)' : 'var(--lux-text-muted, #999)',
      borderBottom: active ? '1.5px solid var(--lux-text, #1a1a1a)' : '1.5px solid transparent',
      background: 'transparent',
      opacity: active ? 1 : 0.7,
    }}
  >
    {label}
    {count !== undefined && <span className="ml-1" style={{ opacity: 0.4 }}>{count}</span>}
  </button>
);

/* ── Character Info Panel (Phoenix-style: number + DNA icon, type label, lore, traits grid) ── */
const CharacterInfoPanel: React.FC<{
  item: NormalizedItem;
  onEditProfile?: (item: NormalizedItem) => void;
}> = ({ item, onEditProfile }) => {
  const dnaLabel = item.traits.find(t => t.label.toLowerCase() === 'dna')?.value;

  return (
    <div
      className="pointer-events-auto max-w-[440px] w-full"
      style={{ padding: '0 0 16px 0' }}
    >
      {/* 1. Eyebrow — CLONE X / ANIMUS */}
      <div className="mb-2">
        <span
          className="text-[11px] font-semibold uppercase tracking-[0.2em]"
          style={{ color: 'var(--lux-text-muted, #777)' }}
        >
          {item.collectionLabel.toUpperCase()}
        </span>
      </div>

      {/* 2. Large name + DNA icon */}
      <div className="flex items-center gap-3 mb-1">
        <h2
          className="font-bold"
          style={{
            color: 'var(--lux-text, #111)',
            fontSize: 'clamp(2rem, 4.5vw, 3rem)',
            letterSpacing: '-0.03em',
            lineHeight: 1.1,
          }}
        >
          {item.name}
        </h2>
        {/* DNA icon — displayed inline like Phoenix */}
        {item.dnaType && (
          <img
            src={`https://api.clonex.wtf/assets/dna-icons/${item.dnaType}.svg`}
            alt={item.dnaType}
            className="flex-shrink-0"
            style={{ width: '34px', height: '34px', opacity: 0.7 }}
            onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
          />
        )}
        {!item.dnaType && item.collection === 'clonex' && (
          <DNAIcon width={30} height={30} style={{ color: 'var(--lux-text-muted)', opacity: 0.25 }} />
        )}
      </div>

      {/* 3. Token ID + DNA type label */}
      <div className="flex items-center gap-2 mb-3">
        <span
          className="text-[11px] font-medium"
          style={{ color: 'var(--lux-text-muted, #888)', letterSpacing: '0.02em' }}
        >
          Token #{item.tokenId}
        </span>
        {dnaLabel && (
          <>
            <span style={{ color: 'var(--lux-text-muted)', opacity: 0.3 }}>·</span>
            <span
              className="inline-block px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.1em]"
              style={{
                color: 'var(--lux-text, #444)',
                background: 'rgba(0,0,0,0.05)',
                borderRadius: '2px',
              }}
            >
              {dnaLabel}
            </span>
          </>
        )}
      </div>

      {/* 4. Lore / description paragraph */}
      {item.description && (
        <p
          className="text-[12px] leading-[1.65] mb-5"
          style={{
            color: 'var(--lux-text-muted, #555)',
            maxWidth: '380px',
            fontFamily: 'inherit',
          }}
        >
          {item.description}
        </p>
      )}

      {/* 5. TRAITS heading + grid (Phoenix bordered two-column) */}
      {item.traits.length > 0 && (
        <div className="mb-5">
          <div
            className="text-[11px] font-bold uppercase tracking-[0.18em] mb-2"
            style={{ color: 'var(--lux-text-muted, #888)' }}
          >
            Traits
          </div>
          <div
            className="grid grid-cols-2 gap-0"
            style={{ maxWidth: '400px' }}
          >
            {item.traits.slice(0, 8).map((trait, i) => (
              <div
                key={i}
                className="px-3 py-2.5"
                style={{
                  border: '1px solid rgba(0,0,0,0.08)',
                  marginTop: i >= 2 ? '-1px' : 0,
                  marginLeft: i % 2 === 1 ? '-1px' : 0,
                }}
              >
                <div
                  className="text-[9px] font-semibold uppercase tracking-[0.12em] mb-0.5"
                  style={{ color: 'var(--lux-text-muted, #999)' }}
                >
                  {trait.label}
                </div>
                <div
                  className="text-[12px] font-bold uppercase tracking-wide truncate"
                  style={{ color: 'var(--lux-text, #222)' }}
                >
                  {trait.value}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 6. CTA buttons — View on OpenSea + Character Profile */}
      <div className="flex items-center gap-3 flex-wrap">
        <button
          className="pointer-events-auto inline-flex items-center gap-2 px-5 py-2 text-[10px] font-semibold uppercase tracking-[0.15em] transition-all"
          style={{
            color: 'var(--lux-text, #333)',
            background: 'transparent',
            border: '1px solid rgba(0,0,0,0.12)',
            borderRadius: '2px',
          }}
          onMouseEnter={e => {
            e.currentTarget.style.background = 'rgba(0,0,0,0.04)';
            e.currentTarget.style.borderColor = 'rgba(0,0,0,0.25)';
          }}
          onMouseLeave={e => {
            e.currentTarget.style.background = 'transparent';
            e.currentTarget.style.borderColor = 'rgba(0,0,0,0.12)';
          }}
          onClick={() => {
            window.open(`https://opensea.io/assets/ethereum/${item.contract}/${item.tokenId}`, '_blank');
          }}
        >
          View on OpenSea
          <svg className="w-3 h-3" style={{ opacity: 0.35 }} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M7 17L17 7M17 7H7M17 7v10" />
          </svg>
        </button>

        {/* Edit the token's character profile (owner only; checked server-side) */}
        {(item.collection === 'clonex' || item.collection === 'animus') && onEditProfile && (
          <button
            className="pointer-events-auto inline-flex items-center gap-2 px-5 py-2 text-[10px] font-semibold uppercase tracking-[0.15em] transition-all"
            style={{
              color: '#fff',
              background: 'var(--lux-accent, #e85d3a)',
              border: '1px solid var(--lux-accent, #e85d3a)',
              borderRadius: '2px',
            }}
            onMouseEnter={e => {
              e.currentTarget.style.filter = 'brightness(1.1)';
              e.currentTarget.style.transform = 'translateY(-1px)';
            }}
            onMouseLeave={e => {
              e.currentTarget.style.filter = 'none';
              e.currentTarget.style.transform = 'none';
            }}
            onClick={() => onEditProfile(item)}
          >
            <svg className="w-3 h-3" style={{ opacity: 0.8 }} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
            Edit Profile
          </button>
        )}

        {/* Public character profile on GRO */}
        {(item.collection === 'clonex' || item.collection === 'animus') && (
          <button
            className="pointer-events-auto inline-flex items-center gap-2 px-5 py-2 text-[10px] font-semibold uppercase tracking-[0.15em] transition-all"
            style={{
              color: 'var(--lux-text, #333)',
              background: 'transparent',
              border: '1px solid rgba(0,0,0,0.12)',
              borderRadius: '2px',
            }}
            onMouseEnter={e => {
              e.currentTarget.style.background = 'rgba(0,0,0,0.04)';
              e.currentTarget.style.borderColor = 'rgba(0,0,0,0.25)';
            }}
            onMouseLeave={e => {
              e.currentTarget.style.background = 'transparent';
              e.currentTarget.style.borderColor = 'rgba(0,0,0,0.12)';
            }}
            onClick={() => {
              window.open(`https://gro.clonex.wtf/nft/${item.contract}/${item.tokenId}`, '_blank');
            }}
          >
            View Profile
            <svg className="w-3 h-3" style={{ opacity: 0.35 }} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M7 17L17 7M17 7H7M17 7v10" />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
};

/* ── Hero Background Layer (clean, no gradient/box — just character image) ── */
const HeroBackground: React.FC<{
  item: NormalizedItem;
}> = ({ item }) => {
  const [imageLoaded, setImageLoaded] = useState(false);
  const heroImage = item.imageFull || item.image;
  const [prevImage, setPrevImage] = useState(heroImage);
  const [fadeIn, setFadeIn] = useState(true);

  useEffect(() => {
    const currentHero = item.imageFull || item.image;
    if (currentHero !== prevImage) {
      setFadeIn(false);
      setImageLoaded(false);
      const t = setTimeout(() => {
        setPrevImage(currentHero);
        setFadeIn(true);
      }, 200);
      return () => clearTimeout(t);
    }
  }, [item.imageFull, item.image, prevImage]);

  return (
    <>
      {/* Clean white background — no gradient, no box */}
      <div className="absolute inset-0" style={{ background: '#fafafa' }} />

      {/* Featured character — right side, shifted up toward top */}
      <div
        className="absolute right-0 top-0 bottom-0 flex items-start justify-center transition-opacity duration-600 pointer-events-none"
        style={{
          width: '55%',
          paddingTop: '24px',
          opacity: fadeIn && imageLoaded ? 1 : 0,
        }}
      >
        {heroImage && (
          <img
            src={heroImage}
            alt={item.name}
            className="object-contain"
            style={{
              width: '100%',
              height: '85%',
              maxHeight: 'calc(100vh - 200px)',
              filter: 'drop-shadow(0 24px 60px rgba(0,0,0,0.15))',
            }}
            onLoad={() => setImageLoaded(true)}
          />
        )}
        {!heroImage && (
          <DNAIcon
            width={100}
            height={100}
            style={{ color: 'var(--lux-text-muted, #ddd)', opacity: 0.1 }}
          />
        )}
      </div>
    </>
  );
};

/* ── Thumbnail Carousel (refined, image-first) ── */
const CollectionCarousel: React.FC<{
  items: NormalizedItem[];
  selectedId: string;
  onSelect: (item: NormalizedItem) => void;
}> = ({ items, selectedId, onSelect }) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  const scroll = useCallback((direction: 'left' | 'right') => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({
      left: direction === 'left' ? -el.clientWidth * 0.6 : el.clientWidth * 0.6,
      behavior: 'smooth',
    });
  }, []);

  // Keyboard navigation
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        const idx = items.findIndex(i => i.id === selectedId);
        if (idx === -1) return;
        const next = e.key === 'ArrowLeft'
          ? (idx > 0 ? idx - 1 : items.length - 1)
          : (idx < items.length - 1 ? idx + 1 : 0);
        onSelect(items[next]);
        const el = scrollRef.current;
        if (el) {
          const card = el.children[next] as HTMLElement;
          card?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [items, selectedId, onSelect]);

  if (items.length === 0) return null;

  return (
    <div className="relative">
      {/* Nav arrows */}
      {items.length > 5 && (
        <>
          <button
            onClick={() => scroll('left')}
            className="absolute left-0 top-1/2 -translate-y-1/2 z-20 w-8 h-8 flex items-center justify-center transition-opacity hover:opacity-100"
            style={{ opacity: 0.5, background: 'rgba(255,255,255,0.8)', borderRadius: '50%' }}
            aria-label="Previous"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <button
            onClick={() => scroll('right')}
            className="absolute right-0 top-1/2 -translate-y-1/2 z-20 w-8 h-8 flex items-center justify-center transition-opacity hover:opacity-100"
            style={{ opacity: 0.5, background: 'rgba(255,255,255,0.8)', borderRadius: '50%' }}
            aria-label="Next"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </>
      )}

      {/* Track */}
      <div
        ref={scrollRef}
        className="flex gap-2.5 overflow-x-auto scroll-smooth px-1 py-1"
        style={{
          scrollbarWidth: 'none',
          msOverflowStyle: 'none',
          scrollSnapType: 'x proximity',
        }}
      >
        <style>{`div::-webkit-scrollbar { display: none; }`}</style>

        {items.map(item => {
          const isActive = item.id === selectedId;
          return (
            <button
              key={item.id}
              onClick={() => onSelect(item)}
              className="flex-shrink-0 group transition-all duration-200 focus:outline-none"
              style={{
                width: '110px',
                scrollSnapAlign: 'center',
                opacity: 1,
                filter: isActive ? 'none' : 'saturate(0.75)',
              }}
              aria-label={`${item.name}`}
              aria-pressed={isActive}
            >
              {/* Image */}
              <div
                className="aspect-square overflow-hidden relative transition-all duration-200"
                style={{
                  borderRadius: '6px',
                  background: '#f3f3f3',
                  boxShadow: isActive
                    ? '0 0 0 2px rgba(0,0,0,0.12), 0 4px 12px rgba(0,0,0,0.08)'
                    : '0 1px 3px rgba(0,0,0,0.04)',
                }}
              >
                {item.image ? (
                  <img
                    src={item.image}
                    alt={item.name}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    loading="lazy"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <DNAIcon width={28} height={28} style={{ color: '#ccc', opacity: 0.3 }} />
                  </div>
                )}
              </div>

              {/* Label — minimal */}
              <div className="mt-1.5 px-0.5">
                <span
                  className="text-[9px] font-medium uppercase tracking-wider block truncate"
                  style={{
                    color: isActive ? 'var(--lux-text, #333)' : 'var(--lux-text-muted, #999)',
                  }}
                >
                  #{item.tokenId}
                </span>
                <span
                  className="text-[8px] uppercase tracking-wider block truncate"
                  style={{
                    color: item.ownership === 'delegated'
                      ? 'rgba(139,92,246,0.5)'
                      : 'var(--lux-text-muted, #bbb)',
                    fontWeight: item.ownership === 'delegated' ? 500 : 400,
                  }}
                >
                  {item.collectionLabel}
                  {item.ownership === 'delegated' && ' · Delegated'}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

/* ── Empty State ── */
const EmptyState: React.FC<{
  filtered: boolean;
  onClearFilters: () => void;
  onRefresh: () => void;
  isLoading: boolean;
}> = ({ filtered, onClearFilters, onRefresh, isLoading }) => (
  <div className="flex flex-col items-center justify-center text-center py-24 px-6">
    <DNAIcon
      width={48}
      height={48}
      className="mb-6"
      style={{ color: 'var(--lux-text-muted)', opacity: 0.08 }}
    />
    {filtered ? (
      <>
        <h3 className="text-lg font-medium mb-2" style={{ color: 'var(--lux-text)', letterSpacing: '-0.01em' }}>
          No items match
        </h3>
        <p className="text-sm mb-6" style={{ color: 'var(--lux-text-muted)' }}>
          Adjust your filters to see more.
        </p>
        <button
          onClick={onClearFilters}
          className="px-5 py-2 text-[11px] font-medium uppercase tracking-wider transition-all"
          style={{
            color: 'var(--lux-text)',
            border: '1px solid rgba(0,0,0,0.12)',
            borderRadius: '2px',
          }}
        >
          Show All
        </button>
      </>
    ) : (
      <>
        <h3 className="text-lg font-medium mb-2" style={{ color: 'var(--lux-text)', letterSpacing: '-0.01em' }}>
          No Characters Found
        </h3>
        <p className="text-sm mb-6" style={{ color: 'var(--lux-text-muted)' }}>
          Connect a wallet with CloneX or Animus NFTs.
        </p>
        <button
          onClick={onRefresh}
          disabled={isLoading}
          className="px-6 py-2.5 text-[11px] font-medium uppercase tracking-wider transition-all"
          style={{
            color: '#fff',
            background: 'var(--lux-text, #111)',
            borderRadius: '2px',
            opacity: isLoading ? 0.5 : 1,
          }}
        >
          {isLoading ? 'Refreshing...' : 'Refresh'}
        </button>
      </>
    )}
  </div>
);

/* ══════════════════════════════════════════════════════════
   MAIN PAGE COMPONENT
   ══════════════════════════════════════════════════════════ */

export const MyCollectionPage: React.FC = () => {
  const { nftData, user, isLoading, refreshSession } = useGmAuth();
  const [collectionFilter, setCollectionFilter] = useState<FilterType>('all');
  const [ownershipFilter, setOwnershipFilter] = useState<OwnershipFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingItem, setEditingItem] = useState<NormalizedItem | null>(null);

  const nfts = nftData?.nfts || [];
  const collections = nftData?.collections || {};
  const breakdown = nftData?.breakdown;

  const normalizedItems = useMemo(
    () => nfts.map(normalizeItem),
    [nfts]
  );

  const filteredItems = useMemo(() => {
    return normalizedItems.filter(item => {
      if (collectionFilter !== 'all' && item.collection !== collectionFilter) return false;
      if (ownershipFilter !== 'all' && item.ownership !== ownershipFilter) return false;
      return true;
    });
  }, [normalizedItems, collectionFilter, ownershipFilter]);

  const availableCollections = useMemo(
    () => Object.entries(collections).filter(([, count]) => count > 0).map(([slug]) => slug),
    [collections]
  );

  const totalOwned = breakdown
    ? Object.values(breakdown.owned).reduce((s, n) => s + n, 0)
    : nfts.filter(n => n.ownership === 'owned').length;
  const totalDelegated = breakdown
    ? Object.values(breakdown.delegated).reduce((s, n) => s + n, 0)
    : nfts.filter(n => n.ownership === 'delegated').length;

  const selectedItem = useMemo(() => {
    if (filteredItems.length === 0) return null;
    if (selectedId) {
      const found = filteredItems.find(i => i.id === selectedId);
      if (found) return found;
    }
    return filteredItems[0];
  }, [filteredItems, selectedId]);

  useEffect(() => {
    if (filteredItems.length > 0 && selectedItem) {
      if (selectedId !== selectedItem.id) {
        setSelectedId(selectedItem.id);
      }
    }
  }, [filteredItems, selectedItem]);

  const handleSelect = useCallback((item: NormalizedItem) => {
    setSelectedId(item.id);
  }, []);

  const clearFilters = useCallback(() => {
    setCollectionFilter('all');
    setOwnershipFilter('all');
  }, []);

  if (!user) return null;

  // Empty state
  if (!selectedItem) {
    return (
      <div className="py-6 space-y-8" style={{ margin: '0 -1.5rem', padding: '24px 24px' }}>
        <div>
          <h2
            className="text-3xl sm:text-4xl font-bold mb-1"
            style={{ color: 'var(--lux-text)', letterSpacing: '-0.02em' }}
          >
            Characters
          </h2>
          <p className="text-[12px] mb-4" style={{ color: 'var(--lux-text-muted)' }}>
            {nfts.length} item{nfts.length !== 1 ? 's' : ''}
          </p>
          <CollectionFilters
            collectionFilter={collectionFilter}
            ownershipFilter={ownershipFilter}
            onCollectionChange={setCollectionFilter}
            onOwnershipChange={setOwnershipFilter}
            collections={collections}
            totalOwned={totalOwned}
            totalDelegated={totalDelegated}
            totalNfts={nfts.length}
            availableCollections={availableCollections}
          />
        </div>
        <EmptyState
          filtered={nfts.length > 0 && filteredItems.length === 0}
          onClearFilters={clearFilters}
          onRefresh={refreshSession}
          isLoading={isLoading}
        />
      </div>
    );
  }

  return (
    <div className="relative" style={{ minHeight: 'calc(100vh - 72px)', margin: '0 -1.5rem' }}>

      {/* ── Full-bleed Hero Background ── */}
      <div className="absolute inset-0 overflow-hidden" style={{ zIndex: 0 }}>
        <HeroBackground item={selectedItem} />
      </div>

      {/* ── Content layers ── */}
      <div className="relative flex flex-col px-6 sm:px-8" style={{ zIndex: 1, height: 'calc(100vh - 72px)' }}>

        {/* Page header — minimal */}
        <div className="pt-5 pb-3 flex-shrink-0">
          <div className="flex items-baseline justify-between">
            <div className="flex items-baseline gap-3">
              <h2
                className="text-xl sm:text-2xl font-bold"
                style={{
                  color: 'var(--lux-text, #111)',
                  letterSpacing: '-0.02em',
                }}
              >
                Characters
              </h2>
              <span
                className="text-[11px] font-medium"
                style={{ color: 'var(--lux-text-muted, #999)' }}
              >
                {filteredItems.length} of {nfts.length}
                {totalDelegated > 0 && (
                  <span style={{ opacity: 0.5 }}>
                    {' '}· {totalOwned} owned · {totalDelegated} delegated
                  </span>
                )}
              </span>
            </div>
            <button
              onClick={() => refreshSession()}
              disabled={isLoading}
              className="text-[10px] font-medium uppercase tracking-wider transition-opacity"
              style={{
                color: 'var(--lux-text-muted)',
                opacity: isLoading ? 0.3 : 0.5,
                cursor: isLoading ? 'not-allowed' : 'pointer',
              }}
            >
              {isLoading ? '...' : 'Refresh'}
            </button>
          </div>
        </div>

        {/* Character info panel — scrollable middle zone */}
        <div className="pt-1 pb-4 pointer-events-none flex-1 min-h-0 overflow-y-auto">
          <CharacterInfoPanel item={selectedItem} onEditProfile={setEditingItem} />
        </div>

        {/* Bottom carousel area — locked to bottom, never moves */}
        {filteredItems.length > 0 && (
          <div className="pb-5 flex-shrink-0">
            {/* Filters inline above carousel */}
            {(availableCollections.length > 1 || totalDelegated > 0) && (
              <div className="mb-2">
                <CollectionFilters
                  collectionFilter={collectionFilter}
                  ownershipFilter={ownershipFilter}
                  onCollectionChange={setCollectionFilter}
                  onOwnershipChange={setOwnershipFilter}
                  collections={collections}
                  totalOwned={totalOwned}
                  totalDelegated={totalDelegated}
                  totalNfts={nfts.length}
                  availableCollections={availableCollections}
                />
              </div>
            )}

            <CollectionCarousel
              items={filteredItems}
              selectedId={selectedItem?.id || ''}
              onSelect={handleSelect}
            />
          </div>
        )}
      </div>

      {editingItem && (
        <Suspense fallback={null}>
          <CharacterProfileEditor
            isOpen
            onClose={() => setEditingItem(null)}
            contract={editingItem.contract}
            tokenId={editingItem.tokenId}
            cloneName={editingItem.name}
            imageUrl={editingItem.image || undefined}
          />
        </Suspense>
      )}
    </div>
  );
};

export default MyCollectionPage;
