'use client';

// CloneX Universal Login — Embed Sign-In Button
// Navbar button: "SIGN IN" (anonymous) or avatar pill (authenticated).
// Dispatches OPEN_LOGIN_MODAL_EVENT to open the modal.
// Uses DNAIcon from embed assets (identical across all apps).
// Source of truth: gm-login (do NOT edit in consumer apps)

import React from 'react';
import { useEmbedAuth } from './AuthProvider';
import { OPEN_LOGIN_MODAL_EVENT } from './types';
import { DNAIcon } from './assets/dnaIcon';

export function SignInButton() {
  const { status, wallet, profile } = useEmbedAuth();

  const displayName =
    profile?.displayName ||
    (wallet ? `${wallet.slice(0, 6)}...${wallet.slice(-4)}` : null);

  const isAuthenticated = status === 'authenticated' && !!wallet;

  const openLoginModal = () => {
    window.dispatchEvent(new CustomEvent(OPEN_LOGIN_MODAL_EVENT));
  };

  if (isAuthenticated) {
    return (
      <button
        className="lux-signin lux-signin--pill"
        onClick={openLoginModal}
        aria-label="Open account menu"
      >
        {profile?.avatar ? (
          <img src={profile.avatar} alt="" className="lux-signin__avatar" />
        ) : (
          <DNAIcon width={18} height={18} className="lux-signin__icon" />
        )}
        <span className="lux-signin__name">{displayName}</span>
      </button>
    );
  }

  return (
    <button
      className="lux-signin"
      onClick={openLoginModal}
      aria-label="Sign in"
    >
      <DNAIcon width={18} height={18} className="lux-signin__icon" style={{ opacity: 0.5 }} />
      <span className="lux-signin__label">SIGN IN</span>
    </button>
  );
}
