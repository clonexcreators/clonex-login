// LuxuryNavbar — Source-of-truth shared navbar for the clonex.wtf ecosystem
// Layout: MENU (left) | CLONEX.wtf (center) | SIGN IN / User Pill (right)

import React, { useState } from 'react';
import { MenuOverlay } from './MenuOverlay';
import { SignInButton } from './SignInButton';

const BRAND_URL = import.meta.env.VITE_PUBLIC_SITE_BASE || 'https://www.clonex.wtf';

interface LuxuryNavbarProps {
  /** Routes passed through to the SignInButton → UniversalLoginModal */
  routes?: { profile?: string; collections?: string; home?: string };
  /** SPA navigation callback (from SignInButton modal navigation) */
  onNavigate?: (route: string) => void;
}

export const LuxuryNavbar: React.FC<LuxuryNavbarProps> = ({ routes = {}, onNavigate }) => {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      <nav className="lux-navbar" role="navigation" aria-label="Main navigation">
        <div className="lux-navbar__inner">
          {/* Left: MENU */}
          <button
            className="lux-navbar__menu-btn"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
            aria-expanded={menuOpen}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
            <span className="lux-navbar__menu-label">MENU</span>
          </button>

          {/* Center: Brand */}
          <a href={BRAND_URL} className="lux-navbar__brand">
            CLONEX<span className="lux-navbar__brand-dot">.wtf</span>
          </a>

          {/* Right: Sign In / User Pill */}
          <SignInButton routes={routes} onNavigate={onNavigate} />
        </div>
      </nav>

      {/* Full-screen menu overlay */}
      <MenuOverlay isOpen={menuOpen} onClose={() => setMenuOpen(false)} />
    </>
  );
};

export default LuxuryNavbar;
