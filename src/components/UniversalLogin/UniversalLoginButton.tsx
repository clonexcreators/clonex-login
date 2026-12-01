// CloneX Universal Login Button - Self-Contained Deployable Component
// Version: 1.1.0 - Dropdown modal positioning anchored below button
// Can be deployed to: Web apps, iOS (WebView), UE5 Phoenix Frontend

import React, { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import { useGmAuth } from '../../hooks/useGmAuth';
import LoginModal from '../../embed/LoginModal';
import { DEFAULT_AVATAR_SIMPLE } from '../../constants/defaultAvatar';

export interface UniversalLoginRoutes {
  profile?: string;
  collections?: string;
  home?: string;
}

export interface UniversalLoginButtonProps {
  /** Route configuration for navigation links in modal */
  routes?: UniversalLoginRoutes;
  /** Variant: 'default' shows full button, 'compact' shows smaller version, 'minimal' shows icon only */
  variant?: 'default' | 'compact' | 'minimal';
  /** Custom class name for the trigger button */
  className?: string;
  /** Callback when navigation is requested (for SPA routing) */
  onNavigate?: (route: string) => void;
}

/**
 * UniversalLoginButton - Single deployable component for CloneX authentication
 *
 * Features:
 * - Displays appropriate state: Connect / Sign In / Avatar+Name
 * - Opens UniversalLoginModal with full functionality
 * - Completely self-contained - no navbar dependencies
 * - Portable across CloneX ecosystem (web, iOS, UE5)
 *
 * Usage:
 * ```tsx
 * <UniversalLoginButton
 *   routes={{ profile: '/profile', collections: '/collections' }}
 *   onNavigate={(route) => router.push(route)}
 * />
 * ```
 */
export const UniversalLoginButton: React.FC<UniversalLoginButtonProps> = ({
  routes = {},
  variant = 'default',
  className = '',
  onNavigate
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { authStatus, user, nftData, isAuthenticated, isLoading } = useGmAuth();

  // Ref to track button position for dropdown positioning
  const buttonRef = useRef<HTMLDivElement>(null);
  const [anchorPosition, setAnchorPosition] = useState<{ top: number; right: number } | null>(null);

  // Update anchor position when modal opens
  const updateAnchorPosition = useCallback(() => {
    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      setAnchorPosition({
        top: rect.bottom + 8, // 8px gap below button
        right: window.innerWidth - rect.right, // Distance from right edge
      });
    }
  }, []);

  // Recalculate position on window resize
  useEffect(() => {
    if (isModalOpen) {
      updateAnchorPosition();
      window.addEventListener('resize', updateAnchorPosition);
      return () => window.removeEventListener('resize', updateAnchorPosition);
    }
  }, [isModalOpen, updateAnchorPosition]);

  const handleOpenModal = useCallback(() => {
    updateAnchorPosition();
    setIsModalOpen(true);
  }, [updateAnchorPosition]);

  // Get avatar URL from user profile or default
  // Compute directly from user object (not useMemo) to ensure reactivity
  // when profile data loads asynchronously after initial auth
  const avatarUrl = user?.avatar?.url || DEFAULT_AVATAR_SIMPLE;

  // Get display name: profile name > ENS > truncated address
  // Compute directly from user object (not useMemo) to ensure reactivity
  const displayName = user?.displayName
    || (user?.walletAddress
        ? `${user.walletAddress.slice(0, 6)}...${user.walletAddress.slice(-4)}`
        : 'Connect');

  // Calculate NFT counts for badge - check both collections and nftCollections
  const nftCount = useMemo(() => {
    // Try totalNFTs first (most reliable)
    if (nftData?.totalNFTs) return nftData.totalNFTs;
    // Try top-level collections (simple counts from API)
    if (nftData?.collections) {
      const clonex = nftData.collections.clonex || 0;
      const animus = nftData.collections.animus || 0;
      return clonex + animus;
    }
    // Fall back to nftCollections (detailed token data)
    if (nftData?.nftCollections) {
      const clonex = nftData.nftCollections.clonex?.count || 0;
      const animus = nftData.nftCollections.animus?.count || 0;
      return clonex + animus;
    }
    return 0;
  }, [nftData]);

  // Handle navigation from modal
  const handleNavigate = (route: string) => {
    setIsModalOpen(false);
    if (onNavigate) {
      onNavigate(route);
    } else if (route.startsWith('http')) {
      window.location.href = route;
    } else {
      window.location.href = route;
    }
  };

  // Render button based on auth state
  const renderButton = () => {
    // Loading states
    if (authStatus === 'booting' || authStatus === 'authenticating' || authStatus === 'loading_nfts' || isLoading) {
      const loadingLabels: Record<string, string> = {
        booting: 'DNA Decoding',
        authenticating: 'Signing...',
        loading_nfts: 'Verifying...'
      };
      const label = loadingLabels[authStatus] || 'Connecting...';

      return (
        <button
          disabled
          className={`
            flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-sm
            bg-[var(--lux-surface)] text-[var(--lux-text-muted)] cursor-not-allowed
            border border-[var(--lux-border)]
            ${className}
          `}
        >
          <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          {variant !== 'minimal' && <span>{label}</span>}
        </button>
      );
    }

    // Authenticated state - Show Avatar + Name
    if (authStatus === 'ready' && user) {
      if (variant === 'minimal') {
        return (
          <button
            onClick={handleOpenModal}
            className={`
              relative w-10 h-10 rounded-full overflow-hidden
              border border-[var(--lux-border)] hover:border-[var(--accent)]
              transition-all hover:scale-105 shadow-md
              ${className}
            `}
            aria-label="Open account menu"
          >
            <img
              src={avatarUrl}
              alt="Profile"
              className="w-full h-full object-cover"
            />
            {nftCount > 0 && (
              <div className="absolute -bottom-0.5 -right-0.5 w-4 h-4 bg-green-500 rounded-full border-2 border-[var(--lux-border)] flex items-center justify-center">
                <span className="text-[8px] font-bold text-white">✓</span>
              </div>
            )}
          </button>
        );
      }

      if (variant === 'compact') {
        return (
          <button
            onClick={handleOpenModal}
            className={`
              flex items-center gap-2 px-3 py-1.5 rounded-xl
              bg-white border border-[var(--lux-border)]
              hover:border-[var(--accent)] hover:shadow-lg
              transition-all
              ${className}
            `}
            aria-label="Open account menu"
          >
            <img
              src={avatarUrl}
              alt="Profile"
              className="w-7 h-7 rounded-full object-cover border border-[var(--lux-border)]"
            />
            <span className="font-bold text-sm text-black truncate max-w-[100px]">
              {displayName}
            </span>
          </button>
        );
      }

      // Default variant - full button with avatar, name, and indicator
      return (
        <button
          onClick={handleOpenModal}
          className={`
            flex items-center gap-3 px-4 py-2 rounded-xl
            bg-white border border-[var(--lux-border)]
            hover:border-[var(--accent)] hover:shadow-lg
            transition-all group
            ${className}
          `}
          aria-label="Open account menu"
        >
          {/* Avatar */}
          <div className="relative">
            <img
              src={avatarUrl}
              alt="Profile"
              className="w-9 h-9 rounded-full object-cover border-2 border-[var(--lux-border)] group-hover:border-[var(--accent)] transition-colors"
            />
            <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-green-500 rounded-full border-2 border-[var(--lux-border)]" />
          </div>

          {/* Name & Address */}
          <div className="flex flex-col items-start">
            <span className="font-bold text-sm text-black leading-tight truncate max-w-[120px]">
              {displayName}
            </span>
            {user.walletAddress && user.displayName && (
              <span className="text-[10px] text-[var(--lux-text-muted)] font-mono leading-tight">
                {user.walletAddress.slice(0, 6)}...{user.walletAddress.slice(-4)}
              </span>
            )}
          </div>

          {/* Dropdown indicator */}
          <svg className="w-4 h-4 text-[var(--lux-text-muted)] group-hover:text-[var(--accent)] transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>
      );
    }

    // Wallet connected but not signed in
    if (authStatus === 'wallet_connected') {
      return (
        <button
          onClick={handleOpenModal}
          className={`
            flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-sm
            bg-[var(--accent)] text-[var(--accent-contrast)]
            border-2 border-[var(--accent)]
            hover:brightness-110
            shadow-lg hover:shadow-md transition-all
            ${className}
          `}
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
          </svg>
          {variant !== 'minimal' && <span>Sign In</span>}
        </button>
      );
    }

    // Not connected - Show Connect button
    return (
      <button
        onClick={handleOpenModal}
        className={`
          flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-sm
          bg-[var(--accent)] text-[var(--accent-contrast)]
          border-2 border-[var(--accent)]
          hover:brightness-110
          shadow-lg hover:shadow-md transition-all
          ${className}
        `}
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
        </svg>
        {variant !== 'minimal' && <span>Connect</span>}
      </button>
    );
  };

  return (
    <div ref={buttonRef} className="relative">
      {renderButton()}
      <LoginModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        position="dropdown"
      />
    </div>
  );
};

export default UniversalLoginButton;
