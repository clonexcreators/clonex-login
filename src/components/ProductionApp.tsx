// CloneX Universal Login - Production App (Full UI) with Error Boundaries
// v4.0.0: Embed module auth (replaces wagmi/RainbowKit/Zustand)
// Auth is provided by EmbedAuthProvider from universal-login-pkg v3.0.0

import React, { lazy, Suspense, useEffect, Component, ErrorInfo, ReactNode } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, NavLink } from 'react-router-dom';
import { EmbedAuthProvider } from '../embed/AuthProvider';
import '../embed/embed.css';
import { useGmAuth } from '../hooks/useGmAuth';
import { useDNAThemes } from '../hooks/useDNAThemes';
import { LuxuryNavbar } from './nav';
import { OPEN_LOGIN_MODAL_EVENT } from '../embed/types';
import { captureOAuthReturn, peekOAuthReturn, takeOAuthReturn } from '../utils/oauthReturn';

const SITE_BASE = import.meta.env.VITE_PUBLIC_SITE_BASE || 'https://www.clonex.wtf';

// Error Boundary Component
interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ProductionApp Error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback || (
        <div className="min-h-screen flex items-center justify-center p-4">
          <div className="max-w-2xl w-full bg-white/90 backdrop-blur-md rounded-2xl border border-[var(--lux-border)] shadow-lg p-8">
            <h2 className="text-2xl font-semibold mb-4 text-red-600">
              Application Error
            </h2>
            <div className="bg-red-50 border border-red-100 rounded-lg p-4 mb-4">
              <p className="font-mono text-sm text-red-800 break-words">
                {this.state.error?.message || 'Unknown error occurred'}
              </p>
            </div>
            <button
              onClick={() => window.location.reload()}
              className="px-6 py-3 bg-[var(--accent)] text-[var(--accent-contrast)] rounded-lg font-bold uppercase hover:brightness-110 transition-all"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// Lazy load major components
const ProfilePageEnhanced = lazy(() =>
  import('./ProfilePageEnhanced').then(module => ({
    default: module.ProfilePage || module.ProfilePageEnhanced || module.default
  }))
);

// CloneOS desktop authorization handoff page — chrome-free, security-sensitive.
const DesktopAuth = lazy(() =>
  import('./DesktopAuth').then(module => ({
    default: module.DesktopAuth || module.default
  }))
);

const ProductionNFTDashboard = lazy(() =>
  import('./ProductionNFTDashboard').then(module => ({
    default: module.ProductionNFTDashboard || module.default
  }))
);

const MyCollectionPage = lazy(() =>
  import('./MyCollectionPage').then(module => ({
    default: module.MyCollectionPage || module.default
  }))
);

// Loading component — background comes from body via DNA theme
const LoadingScreen = () => (
  <div className="min-h-[60vh] flex items-center justify-center">
    <div className="text-center">
      <div className="w-16 h-16 border border-t-transparent rounded-full animate-spin mx-auto mb-4" style={{ borderColor: 'var(--accent)', borderTopColor: 'transparent' }}></div>
      <p className="font-semibold text-2xl dna-accent-text uppercase tracking-wider">
        CLONEX
      </p>
      <p className="font-bold text-sm text-[var(--lux-text-muted)] mt-1">
        DNA Decoding
      </p>
    </div>
  </div>
);

// Main App Content
// DNA Theme Integration: useDNAThemes at app level drives the entire page theme
const AppContent: React.FC = () => {
  const { authStatus, nftData } = useGmAuth();
  const { activeDNA, refreshOwnedDNA } = useDNAThemes();
  const location = useLocation();

  // Derive currentView from URL path
  const currentView = (() => {
    if (location.pathname === '/profile') return 'profile' as const;
    if (location.pathname === '/collections') return 'collections' as const;
    return 'home' as const;
  })();

  // Wire NFT data → DNA theme extraction on auth state changes
  useEffect(() => {
    if (nftData?.nftCollections && nftData.nftCollections.length > 0) {
      refreshOwnedDNA(nftData.nftCollections);
    }
  }, [nftData?.nftCollections, refreshOwnedDNA]);

  // Dev-only DNA theme diagnostics (behind env flag)
  useEffect(() => {
    if (import.meta.env.DEV || import.meta.env.VITE_DNA_DEBUG === 'true') {
      const root = document.documentElement;
      console.log('🧬 [DNA Theme Diagnostic]', {
        activeDNA,
        authStatus,
        'data-dna-theme': root.getAttribute('data-dna-theme'),
        '--accent': root.style.getPropertyValue('--accent') || getComputedStyle(root).getPropertyValue('--accent'),
        '--dna-background': root.style.getPropertyValue('--dna-background') || 'from CSS',
        'data-finish': root.getAttribute('data-finish'),
        nftCount: nftData?.nfts?.length || 0,
      });
    }
  }, [activeDNA, authStatus, nftData]);

  // Determine if we should show authenticated content
  const showAuthenticatedContent = authStatus === 'ready' || authStatus === 'loading_nfts';

  // Signed-in area runs on the ink stage (theme/gm-stage.css).
  useEffect(() => {
    const root = document.documentElement;
    if (showAuthenticatedContent) root.setAttribute('data-gm-stage', 'ink');
    else root.removeAttribute('data-gm-stage');
  }, [showAuthenticatedContent]);

  // OAuth app sign-in: api.clonex.wtf/oauth/authorize sends signed-out users to
  // /login?oauth_redirect=…; once the session exists, hand them back to it.
  const oauthPending = Boolean(peekOAuthReturn());
  useEffect(() => {
    if (!showAuthenticatedContent) return;
    const target = takeOAuthReturn();
    if (target) window.location.assign(target);
  }, [showAuthenticatedContent]);

  return (
    <div className="min-h-screen">
      {/* Luxury Navbar — shared source-of-truth */}
      <LuxuryNavbar
        routes={{
          profile: '/profile',
          collections: '/collections',
        }}
      />

      {!showAuthenticatedContent ? (
        <GuestLanding oauthPending={oauthPending} />
      ) : (
        <div className="gm-stage">
          <AccountBar />
          <main className={currentView === 'profile' ? 'py-8' : undefined}>
            <Suspense fallback={<LoadingScreen />}>
              {currentView === 'home' && <ProductionNFTDashboard />}

              {currentView === 'profile' && (
                <ProfilePageEnhanced />
              )}

              {currentView === 'collections' && (
                <div className="max-w-7xl mx-auto px-4">
                  <MyCollectionPage />
                </div>
              )}
            </Suspense>
          </main>
        </div>
      )}
    </div>
  );
};

// Account bar — identity and collection are always one tap away.
const AccountBar: React.FC = () => (
  <nav className="gm-accountbar" aria-label="Account">
    <div className="gm-accountbar__inner">
      <NavLink to="/" end className="gm-accountbar__tab">Home</NavLink>
      <NavLink to="/collections" className="gm-accountbar__tab">Collection</NavLink>
      <NavLink to="/profile" className="gm-accountbar__tab">Profile</NavLink>
      <span className="gm-accountbar__spacer" />
      <span className="gm-accountbar__status">Session active</span>
    </div>
  </nav>
);

// Guest landing — what GM is, one sign-in action, and the places that work
// without a wallet. Light editorial look shared with www.clonex.wtf.
const GuestLanding: React.FC<{ oauthPending: boolean }> = ({ oauthPending }) => {
  const openSignIn = () => window.dispatchEvent(new CustomEvent(OPEN_LOGIN_MODAL_EVENT));

  // Arriving from an app sign-in: open the sign-in straight away.
  useEffect(() => {
    if (!oauthPending) return;
    const t = window.setTimeout(openSignIn, 150);
    return () => window.clearTimeout(t);
  }, [oauthPending]);

  return (
    <main className="gm-guest">
      <div>
        <span className="gm-guest__kicker">GM · Universal account</span>
        <h1 className="gm-guest__title">
          {oauthPending ? 'Sign in to continue' : 'One sign-in for every CloneX app'}
        </h1>
        <p className="gm-guest__lede">
          {oauthPending
            ? 'An app asked you to sign in with your CloneX account. Connect your wallet and sign the message, and you will go straight back.'
            : 'Connect a wallet or a delegated vault to see your CloneX and Animus, set your name and PFP, and use the same account wherever an app offers Sign in with CloneX.'}
        </p>
        <div className="gm-guest__actions">
          <button type="button" className="gm-guest__cta" onClick={openSignIn}>
            Sign in
          </button>
          {!oauthPending && (
            <a className="gm-guest__cta gm-guest__cta--ghost" href="https://v2.clonex.wtf">
              Try Runtime, no wallet
            </a>
          )}
        </div>
        {!oauthPending && (
          <>
            <ul className="gm-guest__list">
              <li><span>Identity</span>Your name, PFP and linked socials, shared across clonex.wtf.</li>
              <li><span>Collection</span>Every CloneX and Animus you own or hold through delegate.xyz.</li>
              <li><span>Apps</span>The CloneOS desktop app and other Sign in with CloneX apps use this account.</li>
            </ul>
            <p className="gm-guest__browse">
              Just looking? Browse the collection on <a href={`${SITE_BASE}/`}>clonex.wtf</a> or
              look up any clone in <a href="https://gro.clonex.wtf">GRO</a>.
            </p>
          </>
        )}
      </div>
      <figure className="gm-guest__art">
        <img
          src={`${SITE_BASE}/images/creators/hourai-CloneX15161-3d.png`}
          alt="CloneX #15161, a 3D render by @1025Hourai"
          loading="eager"
        />
        <figcaption>CloneX #15161 · Render · @1025Hourai</figcaption>
      </figure>
    </main>
  );
};

// /login — saves a safe oauth_redirect, then shows the normal app at /.
const LoginEntry: React.FC = () => {
  const location = useLocation();
  captureOAuthReturn(new URLSearchParams(location.search).get('oauth_redirect'));
  return <Navigate to="/" replace />;
};

// Main Production App Export
export const ProductionApp: React.FC = () => {
  return (
    <ErrorBoundary>
      <EmbedAuthProvider config={{
        apiBase: import.meta.env.VITE_API_BASE_URL || 'https://api.clonex.wtf',
        walletConnect: import.meta.env.VITE_WALLETCONNECT_PROJECT_ID
          ? { projectId: import.meta.env.VITE_WALLETCONNECT_PROJECT_ID }
          : undefined,
      }}>
        <Router>
          <Routes>
            <Route path="/" element={<AppContent />} />
            <Route path="/profile" element={<AppContent />} />
            <Route path="/collections" element={<AppContent />} />
            {/* OAuth app sign-in entry: keeps ?oauth_redirect through sign-in */}
            <Route path="/login" element={<LoginEntry />} />
            <Route
              path="/desktop-auth"
              element={
                <Suspense fallback={<LoadingScreen />}>
                  <DesktopAuth />
                </Suspense>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Router>
      </EmbedAuthProvider>
    </ErrorBoundary>
  );
};

export default ProductionApp;
