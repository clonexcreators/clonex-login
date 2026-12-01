// CloneX Universal Login - Warm Delegation Section
// File: components/profile/WarmDelegation.tsx
// Version: 1.0.0
// Purpose: Allow users to link vault wallets via Warm.xyz protocol

import React, { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { AccessibleButton } from '../AccessibilityUtils'
import { useGmAuth } from '../../hooks/useGmAuth'

interface VaultWallet {
  address: string
  linkedAt: string
  nftCounts: {
    clonex: number
    animus: number
    total: number
  }
  status: 'active' | 'pending' | 'expired'
  platform: 'warm.xyz' | 'delegate.xyz' | 'unknown'
}

interface WarmDelegationProps {
  onDelegationChange?: () => void
}

// Warm.xyz contract address
const WARM_CONTRACT = '0xC3AA9bc72Bd623168860a1e5c6a4530d3D80456c'

// Format address for display
const formatAddress = (address: string): string => {
  return `${address.slice(0, 6)}...${address.slice(-4)}`
}

// Format relative time
const formatRelativeTime = (dateString: string): string => {
  const date = new Date(dateString)
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)

  if (diffMins < 1) return 'Just now'
  if (diffMins < 60) return `${diffMins} min ago`
  if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`
  if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`
  return date.toLocaleDateString()
}

export const WarmDelegation: React.FC<WarmDelegationProps> = ({ onDelegationChange }) => {
  const { wallet, nftData } = useGmAuth()
  const [vaultWallets, setVaultWallets] = useState<VaultWallet[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [lastVerified, setLastVerified] = useState<string | null>(null)
  const [showLinkModal, setShowLinkModal] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  // Extract vaults from nftData (from auth state)
  const extractVaultsFromNftData = useCallback(() => {
    if (!nftData) return []

    const vaults: VaultWallet[] = []
    const breakdown = nftData.breakdown
    const delegationInfo = nftData.delegationInfo

    // Check warm.xyz vaults from nftData breakdown
    if (breakdown?.['warm.xyz']?.vaults && breakdown['warm.xyz'].vaults.length > 0) {
      breakdown['warm.xyz'].vaults.forEach((vaultAddr: string) => {
        vaults.push({
          address: vaultAddr,
          linkedAt: nftData.lastVerified || new Date().toISOString(),
          nftCounts: {
            clonex: breakdown['warm.xyz'].counts?.clonex || 0,
            animus: breakdown['warm.xyz'].counts?.animus || 0,
            total: Object.values(breakdown['warm.xyz'].counts || {}).reduce((a: number, b: number) => a + (b as number), 0)
          },
          status: 'active',
          platform: 'warm.xyz'
        })
      })
    }

    // Check delegate.xyz vaults from nftData breakdown
    if (breakdown?.['delegate.xyz']?.vaults && breakdown['delegate.xyz'].vaults.length > 0) {
      breakdown['delegate.xyz'].vaults.forEach((vaultAddr: string) => {
        if (!vaults.find(v => v.address.toLowerCase() === vaultAddr.toLowerCase())) {
          vaults.push({
            address: vaultAddr,
            linkedAt: nftData.lastVerified || new Date().toISOString(),
            nftCounts: {
              clonex: breakdown['delegate.xyz'].counts?.clonex || 0,
              animus: breakdown['delegate.xyz'].counts?.animus || 0,
              total: Object.values(breakdown['delegate.xyz'].counts || {}).reduce((a: number, b: number) => a + (b as number), 0)
            },
            status: 'active',
            platform: 'delegate.xyz'
          })
        }
      })
    }

    // Fallback: Check delegationInfo.vaultAddresses (from /api/nft/verify response)
    if (vaults.length === 0 && delegationInfo?.vaultAddresses && delegationInfo.vaultAddresses.length > 0) {
      const delegatedCollections = breakdown?.delegated?.collections || {}
      const delegationType = delegationInfo?.delegationType || 'unknown'
      delegationInfo.vaultAddresses.forEach((vaultAddr: string) => {
        vaults.push({
          address: vaultAddr,
          linkedAt: nftData.lastVerified || new Date().toISOString(),
          nftCounts: {
            clonex: delegatedCollections.clonex || 0,
            animus: delegatedCollections.animus || 0,
            total: (breakdown?.delegated?.total) ||
              Object.values(delegatedCollections).reduce((a: number, b: number) => a + (b as number), 0)
          },
          status: 'active',
          platform: delegationType === 'warm' ? 'warm.xyz' : delegationType === 'delegate' ? 'delegate.xyz' : 'unknown'
        })
      })
    }

    // Also check vaultDetails for per-vault breakdown
    if (vaults.length === 0 && breakdown?.delegated?.vaultDetails && breakdown.delegated.vaultDetails.length > 0) {
      breakdown.delegated.vaultDetails.forEach((detail: any) => {
        // Don't add duplicates
        if (!vaults.find(v => v.address.toLowerCase() === detail.vault?.toLowerCase())) {
          vaults.push({
            address: detail.vault,
            linkedAt: nftData.lastVerified || new Date().toISOString(),
            nftCounts: {
              clonex: detail.counts?.clonex || 0,
              animus: detail.counts?.animus || 0,
              total: detail.total || Object.values(detail.counts || {}).reduce((a: number, b: number) => a + (b as number), 0)
            },
            status: 'active',
            platform: detail.source || 'unknown'
          })
        }
      })
    }

    return vaults
  }, [nftData])

  // Fetch delegation data from API (for refresh)
  const fetchDelegations = useCallback(async (forceRefresh = false) => {
    if (!wallet) return

    try {
      setRefreshing(forceRefresh)
      if (!forceRefresh) setLoading(true)
      setError(null)

      const apiBase = import.meta.env.VITE_API_URL || 'https://api.clonex.wtf'
      // Use the effective endpoint which separates warm.xyz and delegate.xyz
      const endpoint = `${apiBase}/api/nft/effective/${wallet}?validate=true`

      const response = await fetch(endpoint, {
        credentials: 'include'
      })

      if (!response.ok) {
        throw new Error('Failed to fetch delegation data')
      }

      const data = await response.json()

      // Extract vault wallets from delegation info
      const vaults: VaultWallet[] = []

      // Check Warm.xyz vaults (from /api/nft/effective)
      if (data.breakdown?.['warm.xyz']?.vaults && data.breakdown['warm.xyz'].vaults.length > 0) {
        data.breakdown['warm.xyz'].vaults.forEach((vaultAddr: string) => {
          vaults.push({
            address: vaultAddr,
            linkedAt: data.verifiedAt || new Date().toISOString(),
            nftCounts: {
              clonex: data.breakdown['warm.xyz'].counts?.clonex || 0,
              animus: data.breakdown['warm.xyz'].counts?.animus || 0,
              total: Object.values(data.breakdown['warm.xyz'].counts || {}).reduce((a: number, b: number) => a + (b as number), 0)
            },
            status: 'active',
            platform: 'warm.xyz'
          })
        })
      }

      // Check Delegate.xyz vaults (from /api/nft/effective)
      if (data.breakdown?.['delegate.xyz']?.vaults && data.breakdown['delegate.xyz'].vaults.length > 0) {
        data.breakdown['delegate.xyz'].vaults.forEach((vaultAddr: string) => {
          // Don't add duplicates (in case same vault is in both)
          if (!vaults.find(v => v.address.toLowerCase() === vaultAddr.toLowerCase())) {
            vaults.push({
              address: vaultAddr,
              linkedAt: data.verifiedAt || new Date().toISOString(),
              nftCounts: {
                clonex: data.breakdown['delegate.xyz'].counts?.clonex || 0,
                animus: data.breakdown['delegate.xyz'].counts?.animus || 0,
                total: Object.values(data.breakdown['delegate.xyz'].counts || {}).reduce((a: number, b: number) => a + (b as number), 0)
              },
              status: 'active',
              platform: 'delegate.xyz'
            })
          }
        })
      }

      // Fallback: Check delegationInfo.vaultAddresses (from /api/nft/verify structure)
      if (vaults.length === 0 && data.delegationInfo?.vaultAddresses && data.delegationInfo.vaultAddresses.length > 0) {
        const delegatedCollections = data.breakdown?.delegated?.collections || {}
        const delegationType = data.delegationInfo?.delegationType || 'unknown'
        data.delegationInfo.vaultAddresses.forEach((vaultAddr: string) => {
          vaults.push({
            address: vaultAddr,
            linkedAt: data.lastVerified || data.verifiedAt || new Date().toISOString(),
            nftCounts: {
              clonex: delegatedCollections.clonex || 0,
              animus: delegatedCollections.animus || 0,
              total: (data.breakdown?.delegated?.total) ||
                Object.values(delegatedCollections).reduce((a: number, b: number) => a + (b as number), 0)
            },
            status: 'active',
            platform: delegationType === 'warm' ? 'warm.xyz' : delegationType === 'delegate' ? 'delegate.xyz' : 'unknown'
          })
        })
      }

      setVaultWallets(vaults)
      setLastVerified(data.lastVerified || data.verifiedAt || new Date().toISOString())

    } catch (err) {
      console.error('Failed to fetch delegations:', err)
      setError(err instanceof Error ? err.message : 'Failed to load delegation data')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [wallet])

  // First try to use nftData from auth state (already loaded)
  useEffect(() => {
    // If we have nftData, try to extract vaults from it
    if (nftData) {
      const vaultsFromAuth = extractVaultsFromNftData()
      setVaultWallets(vaultsFromAuth)
      setLastVerified(nftData.lastVerified || new Date().toISOString())
      setLoading(false)
      // Don't fetch from API if we already have nftData - it's the source of truth
      return
    }

    // Only fetch from API if we don't have nftData yet
    if (wallet) {
      fetchDelegations()
    } else {
      setLoading(false)
    }
  }, [nftData, wallet, extractVaultsFromNftData, fetchDelegations])

  const handleRefresh = async () => {
    await fetchDelegations(true)
    onDelegationChange?.()
  }

  const handleLinkVault = () => {
    // Open Warm.xyz in a new tab to set up delegation
    window.open('https://warm.xyz', '_blank', 'noopener,noreferrer')
    setShowLinkModal(false)
  }

  const handleLinkDelegateXyz = () => {
    // Open Delegate.xyz in a new tab
    window.open('https://delegate.xyz', '_blank', 'noopener,noreferrer')
    setShowLinkModal(false)
  }

  if (loading) {
    return (
      <div className="animate-pulse">
        <div className="h-6 bg-gray-200 rounded w-1/3 mb-4" />
        <div className="h-20 bg-[var(--lux-surface)] rounded-xl" />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-[#4A4A4A]">
            NFT wallets delegated via <strong>Warm.xyz</strong> or <strong>Delegate.xyz</strong> will appear here.
          </p>
        </div>
        <AccessibleButton
          onClick={handleRefresh}
          variant="outline"
          size="sm"
          disabled={refreshing}
          ariaLabel="Refresh delegation status"
          className="border border-[var(--lux-border)] flex-shrink-0"
        >
          <svg
            className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
            />
          </svg>
        </AccessibleButton>
      </div>

      {/* Error Display */}
      {error && (
        <div className="bg-red-50 border-2 border-[var(--lux-border)] rounded-xl p-4">
          <p className="text-red-700 text-sm">{error}</p>
        </div>
      )}

      {/* Linked Vaults */}
      {vaultWallets.length > 0 ? (
        <div className="space-y-3">
          {vaultWallets.map((vault, index) => (
            <motion.div
              key={vault.address}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              className="bg-gray-50 border border-[var(--lux-border)] rounded-xl p-4"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {/* Vault Icon - Color based on platform */}
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                    vault.platform === 'warm.xyz'
                      ? 'bg-gradient-to-br from-orange-500 to-red-500'
                      : vault.platform === 'delegate.xyz'
                        ? 'bg-gradient-to-br from-blue-500 to-purple-600'
                        : 'bg-gradient-to-br from-gray-400 to-gray-600'
                  }`}>
                    {vault.platform === 'warm.xyz' ? (
                      <span className="text-white text-lg">🔥</span>
                    ) : vault.platform === 'delegate.xyz' ? (
                      <span className="text-white text-lg">🔗</span>
                    ) : (
                      <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                      </svg>
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-black">{formatAddress(vault.address)}</p>
                      {/* Platform Badge */}
                      <span className={`px-2 py-0.5 rounded text-xs font-semibold ${
                        vault.platform === 'warm.xyz'
                          ? 'bg-gradient-to-r from-orange-100 to-red-100 text-orange-700 border border-orange-200'
                          : vault.platform === 'delegate.xyz'
                            ? 'bg-gradient-to-r from-blue-100 to-purple-100 text-blue-700 border border-blue-200'
                            : 'bg-[var(--lux-surface)] text-[var(--lux-text-muted)] border border-[var(--lux-border)]'
                      }`}>
                        {vault.platform === 'warm.xyz' ? '🔥 Warm' : vault.platform === 'delegate.xyz' ? '🔗 Delegate' : 'Unknown'}
                      </span>
                    </div>
                    <p className="text-xs text-[#4A4A4A]">
                      Linked {formatRelativeTime(vault.linkedAt)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  {/* NFT Counts */}
                  <div className="text-right">
                    <p className="text-sm font-bold text-black">
                      {vault.nftCounts.total} NFTs
                    </p>
                    <p className="text-xs text-[#4A4A4A]">
                      {vault.nftCounts.clonex} CloneX, {vault.nftCounts.animus} Animus
                    </p>
                  </div>

                  {/* Status Badge */}
                  <span className={`
                    px-2 py-1 rounded-full text-xs font-semibold
                    ${vault.status === 'active'
                      ? 'bg-[#6EFFC7] text-black'
                      : vault.status === 'pending'
                        ? 'bg-yellow-100 text-yellow-800'
                        : 'bg-red-100 text-red-800'
                    }
                  `}>
                    {vault.status === 'active' ? '● Active' : vault.status}
                  </span>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      ) : (
        /* Empty State */
        <div className="bg-gradient-to-br from-orange-50 to-red-50 border-2 border-dashed border-orange-300 rounded-xl p-6 text-center">
          <div className="w-16 h-16 bg-white border border-[var(--lux-border)] rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="text-3xl">🔥</span>
          </div>
          <h4 className="text-lg font-bold text-black mb-2">No NFT Wallets Linked</h4>
          <p className="text-sm text-[#4A4A4A] mb-4 max-w-sm mx-auto">
            Link your NFT wallet (vault/cold storage) to access your holdings without exposing your main wallet. We recommend using <strong>Warm.xyz</strong> for the best experience.
          </p>
        </div>
      )}

      {/* Link NFT Wallet CTA */}
      <div className="flex gap-3">
        <AccessibleButton
          onClick={() => setShowLinkModal(true)}
          variant="primary"
          className="flex-1 bg-[var(--lux-accent)] text-white border border-[var(--lux-border)]"
          ariaLabel="Link an NFT wallet"
        >
          <span className="mr-2">🔥</span>
          Link NFT Wallet via Warm.xyz
        </AccessibleButton>
      </div>

      {/* Last Verified Timestamp */}
      {lastVerified && (
        <p className="text-xs text-center text-[#4A4A4A]">
          Last verified: {formatRelativeTime(lastVerified)}
        </p>
      )}

      {/* Link Vault Modal */}
      <AnimatePresence>
        {showLinkModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
            onClick={() => setShowLinkModal(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-2xl border border-[var(--lux-border)] max-w-md w-full p-6 shadow-xl"
            >
              <h3 className="text-xl font-semibold text-black mb-4">Link Your NFT Wallet</h3>

              <p className="text-sm text-[#4A4A4A] mb-6">
                Connect your NFT wallet (vault/cold storage) to access your holdings securely.
                We recommend <strong>Warm.xyz</strong> for the simplest setup experience.
              </p>

              <div className="space-y-3">
                {/* Warm.xyz Option - Recommended */}
                <button
                  onClick={handleLinkVault}
                  className="w-full p-4 bg-[var(--lux-accent)] text-white rounded-xl border border-[var(--lux-border)] hover:shadow-lg transition-shadow text-left relative overflow-hidden"
                >
                  <div className="absolute top-0 right-0 bg-white/20 text-xs font-bold px-3 py-1 rounded-bl-lg">
                    ✓ RECOMMENDED
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-bold text-lg">🔥 Warm.xyz</span>
                      </div>
                      <p className="text-sm text-white/90">
                        Simple, secure NFT wallet linking
                      </p>
                      <p className="text-xs text-white/70 mt-1">
                        Best for CloneX holders • One-click setup
                      </p>
                    </div>
                    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                  </div>
                </button>

                {/* Delegate.xyz Option */}
                <button
                  onClick={handleLinkDelegateXyz}
                  className="w-full p-4 bg-[var(--lux-surface)] text-black rounded-xl border-2 border-gray-300 hover:border-[#1C1C1C] hover:bg-gray-200 transition-all text-left"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-bold">🔗 Delegate.xyz</span>
                      <p className="text-sm text-[#4A4A4A]">
                        Advanced delegation options
                      </p>
                      <p className="text-xs text-[var(--lux-text-muted)] mt-1">
                        For power users • More configuration options
                      </p>
                    </div>
                    <svg className="w-5 h-5 text-[#4A4A4A]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                  </div>
                </button>
              </div>

              <div className="mt-6 p-4 bg-orange-50 rounded-xl border border-orange-200">
                <p className="text-xs text-orange-800">
                  <strong>🔥 How it works:</strong> Set up delegation on Warm.xyz (or Delegate.xyz),
                  then return here and click <strong>"Refresh"</strong> to verify. Your connected wallet
                  will then have access to your NFT wallet's holdings.
                </p>
              </div>

              <button
                onClick={() => setShowLinkModal(false)}
                className="w-full mt-4 py-2 text-[#4A4A4A] hover:text-black font-medium transition-colors"
              >
                Cancel
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default WarmDelegation
