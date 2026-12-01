// CloneX Universal Login - Production App (Full UI) with Error Boundaries
// v4.0.0: Embed module auth (replaces wagmi/RainbowKit/Zustand)
// Auth is provided by EmbedAuthProvider from universal-login-pkg v3.0.0

import React, { lazy, Suspense, useEffect, Component, ErrorInfo, ReactNode } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { EmbedAuthProvider } from '../embed/AuthProvider';
import '../embed/embed.css';
import { useGmAuth } from '../hooks/useGmAuth';
import { useDNAThemes } from '../hooks/useDNAThemes';
import { LuxuryNavbar } from './nav';
import { DNAIcon } from '../embed/assets/dnaIcon';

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
        // Unauthenticated welcome screen — luxury minimal
        <div className="flex items-center justify-center p-4 mt-16">
          <div className="max-w-md w-full text-center">
            <DNAIcon
              width={64}
              height={64}
              className="mx-auto mb-6"
              style={{ color: 'var(--lux-text)', opacity: 0.3 }}
            />
            <h2 className="text-3xl font-light tracking-tight mb-3" style={{ color: 'var(--lux-text)' }}>
              Welcome to CloneX
            </h2>
            <p className="text-sm mb-8" style={{ color: 'var(--lux-text-muted)' }}>
              Connect your wallet and sign in to access your DNA profile.
            </p>
          </div>
        </div>
      ) : (
        // Authenticated content with full UI
        <main className="py-8">
          <Suspense fallback={<LoadingScreen />}>
            {currentView === 'home' && (
              <div className="max-w-7xl mx-auto px-4">
                <ProductionNFTDashboard />
              </div>
            )}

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
      )}
    </div>
  );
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
