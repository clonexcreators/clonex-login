// MenuOverlay — Layered slide-down navigation drawer
// Desktop: slide-down panel from navbar, primary left (340px) + secondary right
// Mobile (<1024px): full-width drawer with accordion
// Combined desktop width capped at 50vw. Page remains visible behind subtle backdrop.

import React, { useState, useEffect, useRef, useCallback } from 'react';

const BASE_URL = import.meta.env.VITE_PUBLIC_SITE_BASE || 'https://www.clonex.wtf';

interface MenuItem {
  label: string;
  href: string;
  children?: { label: string; href: string; description?: string }[];
  description?: string;
}

const MENU_ITEMS: MenuItem[] = [
  { label: 'Featured', href: '/', description: 'Curated highlights and latest drops' },
  {
    label: 'Collections',
    href: '/collections',
    description: 'Explore the full CloneX universe',
    children: [
      { label: 'CloneX', href: '/collections/clonex', description: '20,000 unique 3D avatars' },
      { label: 'Animus', href: '/collections/animus', description: 'The companion collection' },
      { label: 'Fashion', href: '/collections/fashion', description: 'Digital wearables and collabs' },
      { label: 'Worlds', href: '/collections/worlds', description: 'Immersive environments' },
      { label: 'Lifestyle', href: '/collections/lifestyle', description: 'Culture and community' },
    ],
  },
  { label: 'Lore', href: '/lore', description: 'The story behind the DNA' },
  { label: 'Creators', href: '/creators', description: 'Artists, builders, visionaries' },
  { label: 'Signal', href: '/signal', description: 'News and announcements' },
  { label: 'Archive', href: '/archive', description: 'Historical records and past drops' },
];

interface MenuOverlayProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MenuOverlay: React.FC<MenuOverlayProps> = ({ isOpen, onClose }) => {
  const [activeItem, setActiveItem] = useState<MenuItem | null>(null);
  const [expandedMobile, setExpandedMobile] = useState<string | null>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const firstFocusRef = useRef<HTMLButtonElement>(null);

  // Reset active item when menu opens
  useEffect(() => {
    if (isOpen) {
      setActiveItem(null);
      setExpandedMobile(null);
      setTimeout(() => firstFocusRef.current?.focus(), 100);
    }
  }, [isOpen]);

  // ESC to close
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  // Click outside to close (backdrop click)
  const handleBackdropClick = useCallback(
    (e: React.MouseEvent) => {
      if (e.target === e.currentTarget) onClose();
    },
    [onClose],
  );

  // Focus trap
  const handleTabTrap = useCallback((e: KeyboardEvent) => {
    if (e.key !== 'Tab' || !drawerRef.current) return;
    const focusable = drawerRef.current.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    document.addEventListener('keydown', handleTabTrap);
    return () => document.removeEventListener('keydown', handleTabTrap);
  }, [isOpen, handleTabTrap]);

  const resolveHref = (path: string) => `${BASE_URL}${path}`;

  // Determine which submenu to show — the hovered item or default to first with children
  const activeSubmenu = activeItem?.children
    ? activeItem
    : null;

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop — subtle dim, page remains visible */}
      <div className="lux-menu-backdrop" onClick={handleBackdropClick} aria-hidden="true" />

      {/* Drawer container — positioned under navbar */}
      <div
        ref={drawerRef}
        className="lux-menu-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Main menu"
      >
        {/* Close button */}
        <button
          ref={firstFocusRef}
          onClick={onClose}
          className="lux-menu-drawer__close"
          aria-label="Close menu"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
          <span>CLOSE</span>
        </button>

        {/* === Desktop: layered panels === */}
        <div className="lux-menu-drawer__desktop">
          {/* Primary panel — fixed-width left */}
          <nav className="lux-menu-drawer__primary">
            {MENU_ITEMS.map((item) => (
              <a
                key={item.label}
                href={resolveHref(item.href)}
                className={`lux-menu-drawer__link ${activeItem?.label === item.label ? 'is-active' : ''}`}
                onMouseEnter={() => setActiveItem(item)}
                onFocus={() => setActiveItem(item)}
              >
                {item.label}
                {item.children && (
                  <svg
                    className="lux-menu-drawer__link-arrow"
                    width="14" height="14" viewBox="0 0 24 24"
                    fill="none" stroke="currentColor" strokeWidth="2"
                  >
                    <path d="M9 18l6-6-6-6" />
                  </svg>
                )}
              </a>
            ))}
          </nav>

          {/* Secondary panel — slides in from right */}
          <div
            className={`lux-menu-drawer__secondary ${activeSubmenu ? 'is-visible' : ''}`}
          >
            {activeSubmenu && (
              <>
                <p className="lux-menu-drawer__desc">{activeSubmenu.description}</p>
                {activeSubmenu.children && (
                  <div className="lux-menu-drawer__submenu">
                    {activeSubmenu.children.map((child) => (
                      <a
                        key={child.label}
                        href={resolveHref(child.href)}
                        className="lux-menu-drawer__sublink"
                      >
                        <span className="lux-menu-drawer__sublink-label">{child.label}</span>
                        {child.description && (
                          <span className="lux-menu-drawer__sublink-desc">{child.description}</span>
                        )}
                      </a>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* === Mobile: full-width accordion === */}
        <nav className="lux-menu-drawer__mobile">
          {MENU_ITEMS.map((item) => (
            <div key={item.label} className="lux-menu-drawer__mobile-group">
              {item.children ? (
                <>
                  <button
                    className="lux-menu-drawer__mobile-link"
                    onClick={() =>
                      setExpandedMobile(expandedMobile === item.label ? null : item.label)
                    }
                    aria-expanded={expandedMobile === item.label}
                  >
                    {item.label}
                    <svg
                      className={`lux-menu-drawer__chevron ${expandedMobile === item.label ? 'is-open' : ''}`}
                      width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                    >
                      <path d="M6 9l6 6 6-6" />
                    </svg>
                  </button>
                  {expandedMobile === item.label && (
                    <div className="lux-menu-drawer__mobile-children">
                      {item.children.map((child) => (
                        <a
                          key={child.label}
                          href={resolveHref(child.href)}
                          className="lux-menu-drawer__mobile-child"
                        >
                          {child.label}
                        </a>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <a href={resolveHref(item.href)} className="lux-menu-drawer__mobile-link">
                  {item.label}
                </a>
              )}
            </div>
          ))}
        </nav>
      </div>
    </>
  );
};

export default MenuOverlay;
