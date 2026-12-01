/**
 * Binary Access Control for CloneX Universal Login
 *
 * Access is binary: hasAccess true or false.
 * A wallet has access if it owns (or has delegated) 1+ CloneX OR 1+ Animus.
 * There are NO tiers, NO badges, NO levels.
 *
 * The backend (constants.js) returns hasAccess as a boolean.
 * This file provides frontend helpers that match the backend logic.
 */

// ============================================================================
// Legacy AccessLevel type - kept for backward compatibility with API responses
// The backend still returns an accessLevel string, but access gating is binary.
// ============================================================================

export type AccessLevel = string;

// ============================================================================
// Binary Access Check
// ============================================================================

/**
 * Check if a wallet has access based on NFT holdings.
 * Access requires 1+ CloneX OR 1+ Animus (owned or delegated).
 */
export const hasAccess = (collections: {
  clonex: number;
  animus: number;
  animus_eggs?: number;
  clonex_vials?: number;
}): boolean => {
  return (collections.clonex || 0) + (collections.animus || 0) > 0;
};

/**
 * Get the total number of eligible NFTs (CloneX + Animus).
 */
export const getEligibleNFTCount = (collections: {
  clonex: number;
  animus: number;
}): number => {
  return (collections.clonex || 0) + (collections.animus || 0);
};

/**
 * Get a human-readable access reason.
 */
export const getAccessReason = (collections: {
  clonex: number;
  animus: number;
}): string => {
  const parts: string[] = [];
  if (collections.clonex > 0) parts.push(`${collections.clonex} CloneX`);
  if (collections.animus > 0) parts.push(`${collections.animus} Animus`);
  return parts.length > 0 ? parts.join(' + ') : 'No qualifying NFTs';
};

// ============================================================================
// Subdomain Access - Binary (gated vs public)
// ============================================================================

/** Subdomains that require NFT access (1+ CloneX or 1+ Animus) */
const GATED_SUBDOMAINS = ['gro', 'profile', 'lore', 'lab', 'research', 'admin'];

/** Subdomains accessible to all visitors */
const PUBLIC_SUBDOMAINS = ['gm'];

/**
 * Check if a wallet with given access can visit a subdomain.
 * Gated subdomains require hasAccess === true.
 * Public subdomains are open to everyone.
 *
 * @deprecated The accessLevel parameter is accepted for backward compatibility
 * but is not used. Access is determined by hasAccessFlag.
 */
export const hasSubdomainAccess = (
  _accessLevel: AccessLevel | string | undefined,
  targetSubdomain: string,
  hasAccessFlag?: boolean
): boolean => {
  const subdomain = targetSubdomain.toLowerCase();

  // Public subdomains are always accessible
  if (PUBLIC_SUBDOMAINS.includes(subdomain)) return true;

  // If hasAccessFlag is explicitly provided, use it
  if (hasAccessFlag !== undefined) return hasAccessFlag;

  // Backward compat: if accessLevel is a non-empty string that isn't 'LOST_CODE',
  // treat as having access. This handles legacy API responses.
  if (_accessLevel && _accessLevel !== 'LOST_CODE') return true;

  return false;
};

/**
 * @deprecated Use hasAccess() instead. Kept for backward compatibility.
 * Returns a legacy-style access level string based on binary access check.
 */
export const calculateAccessLevel = (collections: {
  clonex: number;
  animus: number;
  animus_eggs: number;
  clonex_vials: number;
}): string => {
  return hasAccess(collections) ? 'ACCESS_GRANTED' : 'LOST_CODE';
};
