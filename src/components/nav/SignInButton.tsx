// SignInButton — Luxury minimal SIGN IN / User Pill for the shared navbar
// Uses dna.svg as default icon. Opens the existing UniversalLoginModal.

import React, { useState, useRef, useCallback, useEffect } from 'react';
import { useGmAuth } from '../../hooks/useGmAuth';
import LoginModal from '../../embed/LoginModal';
import { DNAIcon } from '../../embed/assets/dnaIcon';
import { OPEN_LOGIN_MODAL_EVENT } from '../../embed/types';

interface SignInButtonProps {
  routes?: { profile?: string; collections?: string; home?: string };
  onNavigate?: (route: string) => void;
}

export const SignInButton: React.FC<SignInButtonProps> = ({ routes = {}, onNavigate }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { authStatus, user, isLoading } = useGmAuth();
  const buttonRef = useRef<HTMLDivElement>(null);
  const [anchorPosition, setAnchorPosition] = useState<{ top: number; right: number } | null>(null);

  const updateAnchorPosition = useCallback(() => {
    if (buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      setAnchorPosition({ top: rect.bottom + 8, right: window.innerWidth - rect.right });
    }
  }, []);

  useEffect(() => {
    if (isModalOpen) {
      updateAnchorPosition();
      window.addEventListener('resize', updateAnchorPosition);
      return () => window.removeEventListener('resize', updateAnchorPosition);
    }
  }, [isModalOpen, updateAnchorPosition]);

  const openModal = useCallback(() => {
    updateAnchorPosition();
    setIsModalOpen(true);
  }, [updateAnchorPosition]);

  // Page CTAs (guest landing, OAuth return) open this same popover via the
  // shared 'clonex:openLoginModal' event, as on www.clonex.wtf.
  useEffect(() => {
    const onOpen = () => openModal();
    window.addEventListener(OPEN_LOGIN_MODAL_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_LOGIN_MODAL_EVENT, onOpen);
  }, [openModal]);

  const avatarUrl = user?.avatar?.url || null;
  const displayName = user?.displayName
    || (user?.walletAddress ? `${user.walletAddress.slice(0, 6)}...${user.walletAddress.slice(-4)}` : '');

  // --- Loading state ---
  if (authStatus === 'booting' || authStatus === 'authenticating' || authStatus === 'loading_nfts' || isLoading) {
    return (
      <div ref={buttonRef}>
        <button disabled className="lux-signin lux-signin--loading">
          <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
        </button>
      </div>
    );
  }

  // --- Authenticated: User Pill ---
  if (authStatus === 'ready' && user) {
    return (
      <div ref={buttonRef} className="relative">
        <button onClick={openModal} className="lux-signin lux-signin--pill" aria-label="Open account menu">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt=""
              className="lux-signin__avatar"
              onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
            />
          ) : (
            <DNAIcon width={20} height={20} className="lux-signin__avatar" style={{ color: 'var(--accent, #888)' }} />
          )}
          <span className="lux-signin__name">{displayName}</span>
        </button>
        <LoginModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          position="dropdown"
        />
      </div>
    );
  }

  // --- Not connected / wallet_connected: SIGN IN ---
  return (
    <div ref={buttonRef} className="relative">
      <button onClick={openModal} className="lux-signin" aria-label="Sign in">
        <DNAIcon width={16} height={16} className="lux-signin__icon" style={{ color: 'var(--accent, #888)' }} />
        <span className="lux-signin__label">SIGN IN</span>
      </button>
      <LoginModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        position="dropdown"
      />
    </div>
  );
};

export default SignInButton;
