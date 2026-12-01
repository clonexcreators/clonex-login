// useGmAuth — Compatibility façade over the embed auth module.
// Maps useEmbedAuth() into the shape expected by gm-login components
// (ProductionApp, ProfilePageEnhanced, UniversalLoginButton, etc.)
//
// Source of truth for auth logic: src/embed/AuthProvider.tsx

import { useEmbedAuth } from '../embed/AuthProvider';
import type { NFTItem } from '../embed/types';

type AuthStatus = 'booting' | 'idle' | 'wallet_connected' | 'authenticating' | 'loading_nfts' | 'ready' | 'error';

interface GmUser {
  walletAddress: string;
  displayName?: string | null;
  avatar?: { url?: string } | null;
  nftCount?: number;
}

interface NFTCollection {
  slug: string;
  name: string;
  count: number;
  owned: number;
  delegated: number;
}

interface NFTData {
  hasAccess: boolean;
  eligibleNFTs: number;
  totalNFTs: number;
  collections: Record<string, number>;
  nftCollections?: NFTCollection[];
  nfts: NFTItem[];
  breakdown?: {
    owned: Record<string, number>;
    delegated: Record<string, number>;
  };
}

interface GmAuth {
  authStatus: AuthStatus;
  user: GmUser | null;
  wallet: string | undefined;
  isAuthenticated: boolean;
  isLoading: boolean;
  nftData: NFTData | null;
  collections: Record<string, number>;
  updateUserProfile: (partial: Partial<GmUser>) => void;
  refreshSession: () => Promise<void>;
}

export function useGmAuth(): GmAuth {
  const {
    status,
    wallet,
    profile,
    roles,
    collections,
    collectionsBreakdown,
    nftCount,
    nfts: rawNfts,
    refreshSession,
  } = useEmbedAuth();

  // Map embed status → gm authStatus
  let authStatus: AuthStatus;
  switch (status) {
    case 'loading':
      authStatus = 'booting';
      break;
    case 'authenticated':
      authStatus = 'ready';
      break;
    case 'unauthenticated':
    default:
      authStatus = 'idle';
      break;
  }

  const isAuthenticated = status === 'authenticated';
  const isLoading = status === 'loading';

  // Build user object from embed profile
  const user: GmUser | null = isAuthenticated && wallet
    ? {
        walletAddress: wallet,
        displayName: profile?.displayName,
        avatar: profile?.avatar ? { url: profile.avatar } : null,
        nftCount: nftCount || 0,
      }
    : null;

  // Build nftData from embed collections
  const eligibleNFTs = (collections.clonex || 0) + (collections.animus || 0);
  const totalNFTs = nftCount || Object.values(collections).reduce((s, n) => s + n, 0);

  const nftData: NFTData | null = isAuthenticated
    ? {
        hasAccess: eligibleNFTs > 0,
        eligibleNFTs,
        totalNFTs,
        collections,
        nfts: rawNfts || [],
        breakdown: collectionsBreakdown
          ? { owned: collectionsBreakdown.owned || {}, delegated: collectionsBreakdown.delegated || {} }
          : undefined,
        nftCollections: Object.entries(collections)
          .filter(([, count]) => count > 0)
          .map(([slug, count]) => ({
            slug,
            name: slug === 'clonex' ? 'CloneX' : slug.charAt(0).toUpperCase() + slug.slice(1),
            count,
            owned: collectionsBreakdown?.owned?.[slug] ?? count,
            delegated: collectionsBreakdown?.delegated?.[slug] ?? 0,
          })),
      }
    : null;

  // updateUserProfile is a stub — profile updates go through the API
  const updateUserProfile = (_partial: Partial<GmUser>) => {
    // Profile edits are handled by direct API calls in ProfilePageEnhanced
  };

  return {
    authStatus,
    user,
    wallet,
    isAuthenticated,
    isLoading,
    nftData,
    collections,
    updateUserProfile,
    refreshSession,
  };
}

export default useGmAuth;
