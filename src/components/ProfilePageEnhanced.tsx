// CloneX Universal Login - Enhanced Profile Page (v3.7.0 - Single Page Consolidated)
// Refactored: Removed tabbed interface, consolidated ALL profile features into single cohesive page
import React, { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useGmAuth } from '../hooks/useGmAuth'
import { useDNAThemes } from '../hooks/useDNAThemes'
import { DNA_THEMES } from '../theme/dna'
import { DEFAULT_AVATAR_SIMPLE } from '../constants/defaultAvatar'

// Phase 2.5 Enhanced Components
import { AvatarEditorModal } from './profile/AvatarEditorModal'
import { SocialConnections } from './profile/SocialConnections'
import { ProfileResetModal } from './profile/ProfileResetModal'
import { WarmDelegation } from './profile/WarmDelegation'

// Responsive & Accessibility Components
import {
  ResponsiveContainer,
  ResponsiveCard,
  ResponsiveStack
} from './ResponsiveLayout'
import {
  SkipToContent,
  AccessibleButton,
  LiveRegion,
  ProgressBar
} from './AccessibilityUtils'

import { avatarService, NFTAvatar } from '../services/avatarService'

interface ProfilePageProps {
  onNavigateBack?: () => void
}

interface UserProfile {
  walletAddress: string
  displayName: string | null
  bio: string | null
  avatar: {
    url: string | null
    type: 'nft' | 'uploaded' | 'default'
    nftDetails?: {
      contract: string
      tokenId: string
      collection: string
    }
  }
  access: {
    hasAccess: boolean
    eligibleNFTs: number
    accessReason: string
  }
  nfts: {
    collections: Record<string, number>
    totalNFTs: number
    totalDelegatedNFTs: number
  }
  social: {
    discord?: {
      verified: boolean
      username: string | null
      verifiedAt: string | null
    }
    x?: {
      verified: boolean
      username: string | null
      verifiedAt: string | null
    }
    email?: {
      address: string | null
      verified: boolean
      verifiedAt: string | null
    }
    website?: {
      url: string | null
    }
    youtube?: {
      url: string | null
    }
    instagram?: {
      username: string | null
      verified?: boolean
    }
  }
  privacy: {
    profilePublic: boolean
    showNfts: boolean
    showWallet: boolean
  }
  gmPoints: {
    total: number
    lastClaimed: string | null
    totalClaims: number
    canClaim: boolean
  }
  createdAt: string
  updatedAt: string
}

// Section Header Component
const SectionHeader: React.FC<{ title: string; icon: React.ReactNode }> = ({ title, icon }) => (
  <div className="flex items-center gap-3 mb-4">
    <div className="w-8 h-8 rounded-lg bg-[var(--lux-surface)] border border-[var(--lux-border)] flex items-center justify-center">
      {icon}
    </div>
    <h3 className="text-lg font-bold text-[var(--lux-text)]">{title}</h3>
  </div>
)

// Section Divider
const SectionDivider: React.FC = () => (
  <div className="border-t border-[var(--lux-border)] my-8" />
)

export const ProfilePage: React.FC<ProfilePageProps> = ({ onNavigateBack }) => {
  const { wallet, isAuthenticated, nftData, user: gmUser, updateUserProfile, refreshSession } = useGmAuth()

  // DNA Theme system
  const {
    activeDNA,
    availableDNA,
    hasMurakamiDrip,
    setActiveDNA,
    refreshOwnedDNA
  } = useDNAThemes()

  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  // Form state
  const [displayName, setDisplayName] = useState('')
  const [bio, setBio] = useState('')
  const [privacy, setPrivacy] = useState({
    profilePublic: true,
    showNfts: true,
    showWallet: false
  })

  // Username editing state
  const [isEditingName, setIsEditingName] = useState(false)
  const [usernameAvailable, setUsernameAvailable] = useState<boolean | null>(null)
  const [usernameCheckMsg, setUsernameCheckMsg] = useState('')
  const [checkingUsername, setCheckingUsername] = useState(false)
  const [usernameChangeInfo, setUsernameChangeInfo] = useState<{
    remainingChanges: number; maxChangesPerDay: number
  }>({ remainingChanges: 2, maxChangesPerDay: 2 })
  const usernameCheckTimeout = React.useRef<ReturnType<typeof setTimeout> | null>(null)

  // Avatar modal state (combined editor)
  const [showAvatarEditor, setShowAvatarEditor] = useState(false)
  const [showResetModal, setShowResetModal] = useState(false)

  // Theme state
  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem('clonex-dark-mode') === 'true'
  })
  const [murakamiEnabled, setMurakamiEnabled] = useState(hasMurakamiDrip)

  // Apply dark mode to document
  useEffect(() => {
    if (darkMode) {
      document.documentElement.setAttribute('data-theme', 'dark')
      localStorage.setItem('clonex-dark-mode', 'true')
    } else {
      document.documentElement.removeAttribute('data-theme')
      localStorage.setItem('clonex-dark-mode', 'false')
    }
  }, [darkMode])

  // Murakami Drip finish — DISABLED pending redesign (v3.8.0)
  // The toggle state (murakamiEnabled) and detection (hasMurakamiDrip) are preserved.
  // When re-implementing, restore the data-finish attribute and scroll parallax logic here.
  // See git history for the previous implementation.
  //
  // useEffect(() => {
  //   if (murakamiEnabled && hasMurakamiDrip) {
  //     document.documentElement.setAttribute('data-finish', 'murakami')
  //   } else {
  //     document.documentElement.removeAttribute('data-finish')
  //   }
  // }, [murakamiEnabled, hasMurakamiDrip])
  //
  // Scroll listener also disabled (no CSS rules to drive)


  // Sync murakami state when NFT data loads
  useEffect(() => {
    setMurakamiEnabled(hasMurakamiDrip)
  }, [hasMurakamiDrip])

  // Sync avatar from useGmAuth back to local profile state
  // This ensures the Profile Page avatar updates in real-time when changed
  // via the AvatarEditorModal or any other source
  useEffect(() => {
    if (gmUser?.avatar && profile) {
      const gmAvatarUrl = gmUser.avatar.url
      const localAvatarUrl = profile.avatar?.url
      if (gmAvatarUrl && gmAvatarUrl !== localAvatarUrl) {
        setProfile(prev => prev ? { ...prev, avatar: gmUser.avatar as any } : null)
      }
    }
  }, [gmUser?.avatar?.url])

  // Fetch profile on mount
  useEffect(() => {
    if (!isAuthenticated || !wallet) {
      setError('Please authenticate to view your profile')
      setLoading(false)
      return
    }

    fetchProfile()
  }, [isAuthenticated, wallet])

  const fetchProfile = async () => {
    try {
      setLoading(true)
      setError(null)

      const response = await fetch('https://api.clonex.wtf/api/user/profile', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include'
      })

      if (!response.ok) {
        throw new Error(`Failed to load profile: ${response.statusText}`)
      }

      const data = await response.json()
      if (data.success && data.profile) {
        const normalizedProfile: UserProfile = {
          ...data.profile,
          access: data.profile.access || {
            hasAccess: false,
            eligibleNFTs: 0,
            accessReason: 'Unknown'
          },
          nfts: data.profile.nfts || {
            collections: {},
            totalNFTs: 0,
            totalDelegatedNFTs: 0
          },
          social: data.profile.social || {},
          privacy: data.profile.privacy || {
            profilePublic: true,
            showNfts: true,
            showWallet: false
          },
          gmPoints: data.profile.gmPoints || {
            total: 0,
            lastClaimed: null,
            totalClaims: 0,
            canClaim: false
          },
          avatar: data.profile.avatar || {
            url: null,
            type: 'default'
          }
        }
        setProfile(normalizedProfile)
        setDisplayName(normalizedProfile.displayName || '')
        setBio(normalizedProfile.bio || '')
        // If user already has a display name, start in locked mode
        if (normalizedProfile.displayName) {
          setIsEditingName(false)
        } else {
          setIsEditingName(true) // First-time users start in edit mode
        }
        // Capture username change rate limit info
        if (data.profile.usernameChangeInfo) {
          setUsernameChangeInfo({
            remainingChanges: data.profile.usernameChangeInfo.remainingChanges ?? 2,
            maxChangesPerDay: data.profile.usernameChangeInfo.maxChangesPerDay ?? 2
          })
        }
        setPrivacy(data.profile.privacy)

        // Refresh embed session so global auth state reflects profile changes
        // (WalletButton, Connect Modal, etc. derive from embed state)
        refreshSession()

        // Refresh DNA themes from NFT data
        // Map NFTItem[] into the shape refreshOwnedDNA expects:
        //   { collection, metadata: { dna, attributes, ... } }
        if (nftData && nftData.nfts && nftData.nfts.length > 0) {
          const mappedNFTs = nftData.nfts.map((nft: any) => ({
            collection: nft.collection,
            metadata: nft.traits || {},
          }))
          refreshOwnedDNA(mappedNFTs)
        }
      }
    } catch (err: any) {
      setError(err.message)
      console.error('Profile fetch error:', err)
    } finally {
      setLoading(false)
    }
  }

  // Debounced username availability check
  const checkUsernameAvailability = (name: string) => {
    // Clear previous timeout
    if (usernameCheckTimeout.current) {
      clearTimeout(usernameCheckTimeout.current)
    }

    const trimmed = name.trim()

    // Reset if empty or same as current
    if (!trimmed || trimmed === profile?.displayName) {
      setUsernameAvailable(null)
      setUsernameCheckMsg('')
      setCheckingUsername(false)
      return
    }

    // Client-side validation
    if (trimmed.length < 3) {
      setUsernameAvailable(false)
      setUsernameCheckMsg('Must be at least 3 characters')
      return
    }
    if (trimmed.length > 30) {
      setUsernameAvailable(false)
      setUsernameCheckMsg('Must be 30 characters or fewer')
      return
    }
    if (!/^[a-zA-Z0-9_\- ]+$/.test(trimmed)) {
      setUsernameAvailable(false)
      setUsernameCheckMsg('Only letters, numbers, spaces, hyphens, underscores')
      return
    }

    setCheckingUsername(true)
    setUsernameAvailable(null)
    setUsernameCheckMsg('Checking...')

    // Debounce 500ms
    usernameCheckTimeout.current = setTimeout(async () => {
      try {
        const response = await fetch(
          `https://api.clonex.wtf/api/user/profile/check-username?name=${encodeURIComponent(trimmed)}`,
          { credentials: 'include' }
        )
        const data = await response.json()

        if (data.success) {
          setUsernameAvailable(data.available)
          setUsernameCheckMsg(data.available ? '✓ Available' : (data.reason || 'Name is taken'))
        }
      } catch {
        setUsernameCheckMsg('')
        setUsernameAvailable(null)
      } finally {
        setCheckingUsername(false)
      }
    }, 500)
  }

  // Handle display name input change with availability check
  const handleDisplayNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    setDisplayName(value)
    checkUsernameAvailability(value)
  }

  const saveProfile = async () => {
    try {
      // Validate username availability before saving
      const nameChanged = displayName.trim() !== (profile?.displayName || '')
      if (nameChanged && usernameAvailable === false) {
        setError(usernameCheckMsg || 'Please choose an available username')
        return
      }

      setSaving(true)
      setError(null)
      setSuccessMessage(null)

      const response = await fetch('https://api.clonex.wtf/api/user/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify({
          displayName: displayName.trim() || null,
          bio: bio.trim() || null
        })
      })

      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.error || `Failed to update profile: ${response.statusText}`)
      }

      if (data.success && data.profile) {
        setProfile(data.profile)
        setIsEditingName(false) // Lock name field after saving
        setUsernameAvailable(null)
        setUsernameCheckMsg('')

        // Update username change info if returned
        if (data.profile.usernameChangeInfo) {
          setUsernameChangeInfo({
            remainingChanges: data.profile.usernameChangeInfo.remainingChanges ?? 2,
            maxChangesPerDay: data.profile.usernameChangeInfo.maxChangesPerDay ?? 2
          })
        }

        // Refresh embed session so WalletButton reflects name change immediately
        refreshSession()

        setSuccessMessage('Profile updated successfully!')
        setTimeout(() => setSuccessMessage(null), 3000)
      }
    } catch (err: any) {
      setError(err.message)
      console.error('Profile save error:', err)
    } finally {
      setSaving(false)
    }
  }

  const savePrivacy = async () => {
    try {
      setSaving(true)
      setError(null)
      setSuccessMessage(null)

      const response = await fetch('https://api.clonex.wtf/api/user/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify({ privacy })
      })

      if (!response.ok) {
        throw new Error(`Failed to update privacy: ${response.statusText}`)
      }

      const data = await response.json()
      if (data.success && data.profile) {
        setProfile(data.profile)
        setSuccessMessage('Privacy settings updated!')
        setTimeout(() => setSuccessMessage(null), 3000)
      }
    } catch (err: any) {
      setError(err.message)
      console.error('Privacy save error:', err)
    } finally {
      setSaving(false)
    }
  }

  const handleNFTAvatarSelect = async (nft: NFTAvatar) => {
    try {
      setSaving(true)
      setError(null)
      setSuccessMessage(null)

      const response = await avatarService.setNFTAvatar(nft)

      if (response.success && response.profile) {
        // Update local profile state immediately for instant feedback
        setProfile(prev => prev ? { ...prev, avatar: response.profile.avatar } : null)

        // Refresh full profile from server to ensure all data is in sync
        // This guarantees avatar shape consistency across all components
        await fetchProfile()

        setSuccessMessage('Avatar updated successfully!')
        setTimeout(() => setSuccessMessage(null), 3000)
      }
    } catch (err: any) {
      setError(err.message || 'Failed to update avatar')
      console.error('Avatar update error:', err)
    } finally {
      setSaving(false)
    }
  }

  const handleCustomAvatarUpload = async (avatarUrl: string) => {
    try {
      await fetchProfile()

      setSuccessMessage('Custom avatar uploaded successfully!')
      setTimeout(() => setSuccessMessage(null), 3000)
    } catch (err: any) {
      setError(err.message || 'Failed to update profile after upload')
      console.error('Profile refresh error:', err)
    }
  }

  const getCurrentAvatarId = (): string | undefined => {
    if (profile?.avatar.type === 'nft' && profile.avatar.nftDetails) {
      return `${profile.avatar.nftDetails.contract}-${profile.avatar.nftDetails.tokenId}`
    }
    return undefined
  }

  const handleSocialConnectionChange = () => {
    fetchProfile()
  }

  // Calculate profile completion percentage
  const getProfileCompletion = (): number => {
    if (!profile) return 0
    let completed = 0
    const total = 8

    if (profile.displayName) completed++
    if (profile.bio) completed++
    if (profile.avatar.type !== 'default') completed++
    if (profile.social.discord?.verified) completed++
    if (profile.social.x?.verified) completed++
    if (profile.social.email?.verified) completed++
    if (profile.social.website?.url || profile.social.youtube?.url || profile.social.instagram?.username) completed++
    if (activeDNA) completed++

    return Math.round((completed / total) * 100)
  }

  // Calculate NFT counts from live nftData (same logic as ProductionNFTDashboard)
  const getNFTStats = () => {
    if (!nftData) {
      return {
        totalNFTs: 0,
        eligibleNFTs: 0,
        delegatedNFTs: 0,
        ownedNFTs: 0,
        clonex: 0,
        animus: 0,
        clonexOwned: 0,
        clonexDelegated: 0,
        animusOwned: 0,
        animusDelegated: 0,
        hasBreakdown: false
      }
    }

    // Get collections from nftData - check both collections and nftCollections
    let clonexCount = nftData.collections?.clonex || nftData.nftCollections?.clonex?.count || 0
    let animusCount = nftData.collections?.animus || nftData.nftCollections?.animus?.count || 0
    let animusEggsCount = nftData.collections?.animus_eggs || nftData.nftCollections?.animus_eggs?.count || 0
    let clonexVialsCount = nftData.collections?.clonex_vials || nftData.nftCollections?.clonex_vials?.count || 0

    // Get owned/delegated breakdown (shape: { owned: { clonex: N }, delegated: { clonex: N } })
    const breakdown = nftData.breakdown
    const clonexOwned = breakdown?.owned?.clonex || 0
    const clonexDelegated = breakdown?.delegated?.clonex || 0
    const animusOwned = breakdown?.owned?.animus || 0
    const animusDelegated = breakdown?.delegated?.animus || 0

    // Calculate total delegated and owned
    const delegatedCount = breakdown
      ? Object.values(breakdown.delegated || {}).reduce((s: number, n: any) => s + (Number(n) || 0), 0)
      : 0
    const ownedCount = breakdown
      ? Object.values(breakdown.owned || {}).reduce((s: number, n: any) => s + (Number(n) || 0), 0)
      : clonexCount + animusCount + animusEggsCount + clonexVialsCount

    // Calculate from NFT array if collections are empty
    if (clonexCount === 0 && animusCount === 0 && nftData.nfts && nftData.nfts.length > 0) {
      nftData.nfts.forEach((nft: any) => {
        const collection = (nft.collection || nft.collectionName || '').toLowerCase()
        if (collection.includes('clonex') && !collection.includes('vial')) clonexCount++
        else if (collection.includes('animus') && !collection.includes('egg')) animusCount++
        else if (collection.includes('egg')) animusEggsCount++
        else if (collection.includes('vial')) clonexVialsCount++
      })
    }

    const totalNFTs = nftData.totalNFTs || (clonexCount + animusCount + animusEggsCount + clonexVialsCount)
    // Eligible NFTs are CloneX + Animus (main collections that grant access)
    const eligibleNFTs = clonexCount + animusCount

    return {
      totalNFTs,
      eligibleNFTs,
      delegatedNFTs: delegatedCount,
      ownedNFTs: ownedCount,
      clonex: clonexCount,
      animus: animusCount,
      clonexOwned,
      clonexDelegated,
      animusOwned,
      animusDelegated,
      hasBreakdown: !!(breakdown?.owned || breakdown?.delegated)
    }
  }

  const nftStats = getNFTStats()

  // Loading state
  if (loading) {
    return (
      <ResponsiveContainer>
        <motion.div
          className="min-h-screen flex items-center justify-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          <div className="text-center">
            <motion.div
              className="w-16 h-16 border border-[var(--lux-border)] border-t-[var(--accent)] rounded-full mx-auto mb-4"
              animate={{ rotate: 360 }}
              transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
            />
            <p className="text-[var(--lux-text)] font-medium">Loading profile...</p>
          </div>
        </motion.div>
      </ResponsiveContainer>
    )
  }

  // Error state
  if (error && !profile) {
    return (
      <ResponsiveContainer>
        <motion.div
          className="min-h-screen flex items-center justify-center"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <ResponsiveCard variant="elevated" className="max-w-md">
            <div className="text-center p-6">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4 border border-[var(--lux-border)]">
                <svg className="w-8 h-8 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h3 className="text-lg font-bold text-[var(--lux-text)] mb-2">Error Loading Profile</h3>
              <p className="text-red-700 mb-4">{error}</p>
              <AccessibleButton onClick={fetchProfile} variant="primary">
                Try Again
              </AccessibleButton>
            </div>
          </ResponsiveCard>
        </motion.div>
      </ResponsiveContainer>
    )
  }

  if (!profile) return null

  const profileCompletion = getProfileCompletion()

  return (
    <div className="min-h-screen py-8">
      <SkipToContent />

      <ResponsiveContainer size="lg">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="space-y-6"
        >
          {/* ================================================
              PAGE HEADER - Title + Back Button
              ================================================ */}
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-semibold text-[var(--lux-text)] tracking-tight">Profile Settings</h1>
              <p className="text-[var(--lux-text-muted)] font-medium mt-1">Manage your CloneX identity</p>
            </div>
            {onNavigateBack && (
              <AccessibleButton
                onClick={onNavigateBack}
                variant="outline"
                ariaLabel="Go back to previous page"
                className="border border-[var(--lux-border)]"
              >
                <svg className="w-5 h-5 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
                Back
              </AccessibleButton>
            )}
          </div>

          {/* Success/Error Messages */}
          <AnimatePresence>
            {successMessage && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
              >
                <LiveRegion politeness="polite">
                  <div className="bg-emerald-50 border border-[var(--lux-border)] rounded-xl p-4 flex items-center gap-3">
                    <svg className="w-5 h-5 text-[var(--lux-text)] flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <p className="text-[var(--lux-text)] font-medium">{successMessage}</p>
                  </div>
                </LiveRegion>
              </motion.div>
            )}

            {error && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
              >
                <LiveRegion politeness="assertive">
                  <div className="bg-red-100 border border-[var(--lux-border)] rounded-xl p-4 flex items-center gap-3">
                    <svg className="w-5 h-5 text-red-600 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <p className="text-red-700 font-medium">{error}</p>
                  </div>
                </LiveRegion>
              </motion.div>
            )}
          </AnimatePresence>

          {/* ================================================
              IDENTITY CARD - Avatar + Name + Address + Stats
              ================================================ */}
          <div className="lab-surface p-6">
            <ResponsiveStack direction="responsive" gap={6} align="start">
              {/* Avatar Display with Edit Button */}
              <div className="relative flex-shrink-0 group">
                <motion.img
                  src={profile.avatar.url || DEFAULT_AVATAR_SIMPLE}
                  alt="Profile Avatar"
                  className="w-28 h-28 sm:w-36 sm:h-36 rounded-full object-cover border border-[var(--lux-border)]"
                  whileHover={{ scale: 1.02 }}
                  transition={{ type: 'spring', stiffness: 300 }}
                />
                {/* Edit Button - appears on hover */}
                <button
                  onClick={() => setShowAvatarEditor(true)}
                  className="absolute bottom-1 right-1 w-9 h-9 bg-[var(--accent)] rounded-full border border-[var(--lux-border)] flex items-center justify-center shadow-lg hover:brightness-110 transition-all opacity-90 group-hover:opacity-100 hover:scale-110"
                  aria-label="Edit profile picture"
                  title="Edit profile picture"
                >
                  <svg className="w-4 h-4 text-[var(--lux-text)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                  </svg>
                </button>
              </div>

              {/* Identity Info */}
              <div className="flex-1 min-w-0">
                <motion.h2
                  className="text-2xl font-semibold text-[var(--lux-text)] mb-1 truncate"
                  initial={{ x: -20, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={{ delay: 0.1 }}
                >
                  {profile.displayName || 'Anonymous Clone'}
                </motion.h2>

                <p className="text-[var(--lux-text-muted)] font-medium mb-3 font-mono text-sm">
                  {`${profile.walletAddress.slice(0, 6)}...${profile.walletAddress.slice(-4)}`}
                </p>

                {/* Stats Row - Uses live nftData from auth hook */}
                <div className="flex flex-wrap items-center gap-3 mb-3">
                  <span className="lab-badge">
                    {nftStats.eligibleNFTs} Verified NFTs
                  </span>
                  <span className="lab-badge-accent">
                    {nftStats.ownedNFTs || nftStats.totalNFTs} Owned NFTs
                  </span>
                  {nftStats.delegatedNFTs > 0 && (
                    <span className="lab-badge-primary">
                      {nftStats.delegatedNFTs} Delegated NFTs
                    </span>
                  )}
                </div>

                {/* Verified Holdings Breakdown - Per Collection */}
                {(nftStats.clonex > 0 || nftStats.animus > 0) && (
                  <div className="mt-4 pt-3 border-t border-[var(--lux-border)]">
                    <p className="text-xs font-bold text-[var(--lux-text-muted)] uppercase tracking-wide mb-2">Verified Holdings</p>
                    <div className="flex flex-wrap gap-4">
                      {nftStats.clonex > 0 && (
                        <div className="flex items-baseline gap-2">
                          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--lux-text-muted)]">CloneX</span>
                          <span className="text-lg font-light text-[var(--lux-text)]">{nftStats.clonex}</span>
                          {nftStats.hasBreakdown && (
                            <span className="text-[11px] text-[var(--lux-text-muted)]" style={{ opacity: 0.7 }}>
                              {nftStats.clonexOwned} Owned · {nftStats.clonexDelegated} Delegated
                            </span>
                          )}
                        </div>
                      )}
                      {nftStats.animus > 0 && (
                        <div className="flex items-baseline gap-2">
                          <span className="text-xs font-semibold uppercase tracking-wider text-[var(--lux-text-muted)]">Animus</span>
                          <span className="text-lg font-light text-[var(--lux-text)]">{nftStats.animus}</span>
                          {nftStats.hasBreakdown && (
                            <span className="text-[11px] text-[var(--lux-text-muted)]" style={{ opacity: 0.7 }}>
                              {nftStats.animusOwned} Owned · {nftStats.animusDelegated} Delegated
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </ResponsiveStack>

            {/* Profile Completion */}
            <div className="mt-6 pt-4 border-t border-[var(--lux-border)]">
              <ProgressBar
                value={profileCompletion}
                label="Profile Completion"
                showPercentage
                color={activeDNA ? DNA_THEMES[activeDNA]?.accent : '#00C2FF'}
              />
            </div>
          </div>

          {/* ================================================
              DNA THEME - Compact Inline Section
              ================================================ */}
          <div className="lab-surface p-4">
            <div className="flex flex-wrap items-center gap-4">
              {/* DNA Label & Active Indicator */}
              <div className="flex items-center gap-2 min-w-[120px]">
                <span className="text-sm font-bold text-[var(--lux-text)]">DNA Theme</span>
                {activeDNA && (
                  <div
                    className="w-4 h-4 rounded-full border border-[var(--lux-border)]"
                    style={{ backgroundColor: DNA_THEMES[activeDNA]?.accent }}
                    title={DNA_THEMES[activeDNA]?.name}
                  />
                )}
              </div>

              {/* DNA Type Selector - Inline Buttons */}
              {availableDNA && availableDNA.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {availableDNA.map((dnaType) => {
                    const theme = DNA_THEMES[dnaType]
                    const isActive = activeDNA === dnaType
                    return (
                      <button
                        key={dnaType}
                        onClick={() => setActiveDNA(dnaType)}
                        className={`
                          w-9 h-9 rounded-lg border-2 flex items-center justify-center transition-all
                          ${isActive
                            ? 'border-[var(--lux-text)] scale-110 shadow-md'
                            : 'border-[var(--lux-border)] opacity-60 hover:opacity-100 hover:scale-105'
                          }
                        `}
                        style={{ backgroundColor: isActive ? theme?.accent + '20' : 'transparent' }}
                        title={theme?.name}
                        aria-label={`${theme?.name} DNA theme`}
                      >
                        <img
                          src={theme?.icon || `/assets/dna-icons/${dnaType}.svg`}
                          alt={theme?.name}
                          className="w-6 h-6"
                          style={{ filter: isActive ? 'none' : 'grayscale(50%)' }}
                        />
                      </button>
                    )
                  })}
                </div>
              ) : (
                <span className="text-sm text-[var(--lux-text-muted)]">No DNA themes available</span>
              )}

              {/* Divider */}
              <div className="h-6 w-px bg-[var(--lux-surface)] hidden sm:block" />

              {/* Murakami Drip Toggle - Only show if eligible */}
              {hasMurakamiDrip && (
                <button
                  onClick={() => setMurakamiEnabled(!murakamiEnabled)}
                  className={`
                    flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold transition-all border-2
                    ${murakamiEnabled
                      ? 'bg-gradient-to-r from-[#FF6BDA] via-[#00FFA3] to-[#5DA3FF] text-white border-[var(--lux-text)] shadow-md'
                      : 'bg-[var(--lux-surface)] text-[var(--lux-text-muted)] border-gray-300 hover:border-[#FF6BDA]'
                    }
                  `}
                  title={murakamiEnabled ? 'Disable Murakami Drip effect' : 'Enable Murakami Drip effect'}
                >
                  <span className="text-base">✨</span>
                  <span>Drip</span>
                </button>
              )}

              {/* Divider */}
              <div className="h-6 w-px bg-[var(--lux-surface)] hidden sm:block" />

              {/* Dark Mode Toggle */}
              <button
                onClick={() => setDarkMode(!darkMode)}
                className={`
                  flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold transition-all border-2
                  ${darkMode
                    ? 'bg-[var(--lux-text)] text-white border-[var(--lux-text)]'
                    : 'bg-[var(--lux-surface)] text-[var(--lux-text-muted)] border-gray-300 hover:border-[var(--lux-text)]'
                  }
                `}
                title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              >
                {darkMode ? (
                  <>
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0zm-.464 4.95l.707.707a1 1 0 001.414-1.414l-.707-.707a1 1 0 00-1.414 1.414zm2.12-10.607a1 1 0 010 1.414l-.706.707a1 1 0 11-1.414-1.414l.707-.707a1 1 0 011.414 0zM17 11a1 1 0 100-2h-1a1 1 0 100 2h1zm-7 4a1 1 0 011 1v1a1 1 0 11-2 0v-1a1 1 0 011-1zM5.05 6.464A1 1 0 106.465 5.05l-.708-.707a1 1 0 00-1.414 1.414l.707.707zm1.414 8.486l-.707.707a1 1 0 01-1.414-1.414l.707-.707a1 1 0 011.414 1.414zM4 11a1 1 0 100-2H3a1 1 0 000 2h1z" clipRule="evenodd" />
                    </svg>
                    <span>Light</span>
                  </>
                ) : (
                  <>
                    <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z" />
                    </svg>
                    <span>Dark</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* ================================================
              DISPLAY NAME & BIO SECTION
              ================================================ */}
          <div className="lab-surface p-6">
            <SectionHeader
              title="Identity"
              icon={
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              }
            />

            <div className="space-y-4">
              {/* Display Name with Edit/Lock */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-sm font-bold text-[var(--lux-text)]" htmlFor="displayName">
                    Username
                  </label>
                  {profile.displayName && !isEditingName && (
                    <button
                      onClick={() => {
                        if (usernameChangeInfo.remainingChanges <= 0) {
                          setError('You can only change your username twice per 24 hours')
                          return
                        }
                        setIsEditingName(true)
                        setUsernameAvailable(null)
                        setUsernameCheckMsg('')
                      }}
                      className="flex items-center gap-1.5 text-xs font-bold text-[var(--accent)] hover:underline transition-all"
                      title={`${usernameChangeInfo.remainingChanges} changes remaining today`}
                    >
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                      </svg>
                      Edit
                    </button>
                  )}
                </div>

                {isEditingName ? (
                  <>
                    <div className="relative">
                      <input
                        id="displayName"
                        type="text"
                        value={displayName}
                        onChange={handleDisplayNameChange}
                        maxLength={30}
                        placeholder="Choose a unique username"
                        className={`lab-input w-full px-4 py-3 pr-10 ${
                          usernameAvailable === true ? 'border-[var(--lux-border)]' :
                          usernameAvailable === false ? 'border-[var(--lux-border)]' : ''
                        }`}
                        aria-describedby="displayName-help"
                        autoFocus
                      />
                      {checkingUsername && (
                        <div className="absolute right-3 top-1/2 -translate-y-1/2">
                          <svg className="animate-spin h-4 w-4 text-[var(--lux-text-muted)]" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                          </svg>
                        </div>
                      )}
                      {!checkingUsername && usernameAvailable === true && (
                        <div className="absolute right-3 top-1/2 -translate-y-1/2">
                          <svg className="w-5 h-5 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                          </svg>
                        </div>
                      )}
                      {!checkingUsername && usernameAvailable === false && (
                        <div className="absolute right-3 top-1/2 -translate-y-1/2">
                          <svg className="w-5 h-5 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center justify-between mt-1">
                      <p id="displayName-help" className={`text-xs ${
                        usernameAvailable === true ? 'text-green-600' :
                        usernameAvailable === false ? 'text-red-600' : 'text-[var(--lux-text-muted)]'
                      }`}>
                        {usernameCheckMsg || `${displayName.length}/30 characters • Letters, numbers, spaces, hyphens, underscores`}
                      </p>
                      <p className="text-xs text-[var(--lux-text-muted)]">
                        {usernameChangeInfo.remainingChanges} change{usernameChangeInfo.remainingChanges !== 1 ? 's' : ''} left today
                      </p>
                    </div>
                    {profile.displayName && (
                      <button
                        onClick={() => {
                          setIsEditingName(false)
                          setDisplayName(profile.displayName || '')
                          setUsernameAvailable(null)
                          setUsernameCheckMsg('')
                        }}
                        className="mt-1 text-xs text-[var(--lux-text-muted)] hover:text-[var(--lux-text)] transition-colors"
                      >
                        Cancel
                      </button>
                    )}
                  </>
                ) : (
                  <div className="flex items-center gap-3 px-4 py-3 bg-[var(--lux-surface)] border border-[var(--lux-border)] rounded-xl">
                    <span className="font-bold text-[var(--lux-text)] text-lg">{profile.displayName}</span>
                    <svg className="w-4 h-4 text-green-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                    </svg>
                    <span className="text-xs text-green-600 font-medium">Verified</span>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-sm font-bold text-[var(--lux-text)] mb-2" htmlFor="bio">
                  Bio
                </label>
                <textarea
                  id="bio"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  maxLength={500}
                  rows={3}
                  placeholder="Tell us about yourself..."
                  className="lab-input w-full px-4 py-3 resize-none"
                  aria-describedby="bio-help"
                />
                <p id="bio-help" className="mt-1 text-xs text-[var(--lux-text-muted)]">
                  {bio.length}/500 characters
                </p>
              </div>

              <div className="flex justify-end">
                <AccessibleButton
                  onClick={saveProfile}
                  variant="primary"
                  loading={saving}
                  disabled={saving || (isEditingName && displayName.trim().length > 0 && usernameAvailable === false)}
                  className="lab-button-primary px-6 py-2"
                >
                  Save Identity
                </AccessibleButton>
              </div>
            </div>
          </div>

          {/* ================================================
              SOCIAL CONNECTIONS SECTION
              ================================================ */}
          <div className="lab-surface p-6">
            <SectionHeader
              title="Social Connections"
              icon={
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
              }
            />

            <SocialConnections
              connections={profile.social}
              onConnectionChange={handleSocialConnectionChange}
            />
          </div>

          {/* ================================================
              WALLET DELEGATION SECTION (Warm.xyz)
              ================================================ */}
          <div className="lab-surface p-6">
            <SectionHeader
              title="NFT Wallet Delegation"
              icon={
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              }
            />

            <WarmDelegation onDelegationChange={fetchProfile} />
          </div>

          {/* ================================================
              PRIVACY SETTINGS SECTION
              ================================================ */}
          <div className="lab-surface p-6">
            <SectionHeader
              title="Privacy"
              icon={
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              }
            />

            <div className="space-y-3">
              {[
                {
                  key: 'profilePublic',
                  label: 'Public Profile',
                  description: 'Allow others to view your profile'
                },
                {
                  key: 'showNfts',
                  label: 'Show NFTs',
                  description: 'Display your NFT collection publicly'
                },
                {
                  key: 'showWallet',
                  label: 'Show Wallet Address',
                  description: 'Display your full wallet address'
                }
              ].map((setting) => (
                <div key={setting.key} className="flex items-center justify-between p-4 bg-[var(--lux-surface)] border border-[var(--lux-border)] rounded-xl">
                  <div>
                    <h4 className="font-bold text-[var(--lux-text)]">{setting.label}</h4>
                    <p className="text-sm text-[var(--lux-text-muted)]">{setting.description}</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={privacy[setting.key as keyof typeof privacy]}
                      onChange={(e) => setPrivacy({ ...privacy, [setting.key]: e.target.checked })}
                      className="sr-only peer"
                      aria-label={setting.label}
                    />
                    <div className="w-12 h-6 bg-[var(--lux-surface)] peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-[#00C2FF] rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-[var(--lux-border)] after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-[var(--lux-text)] after:border-2 after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#00C2FF]"></div>
                  </label>
                </div>
              ))}

              <div className="flex justify-end pt-2">
                <AccessibleButton
                  onClick={savePrivacy}
                  variant="primary"
                  loading={saving}
                  disabled={saving}
                  className="lab-button-primary px-6 py-2"
                >
                  Save Privacy
                </AccessibleButton>
              </div>
            </div>
          </div>

          {/* ================================================
              ACCOUNT ACTIONS SECTION
              ================================================ */}
          <div className="lab-surface p-6">
            <SectionHeader
              title="Account Actions"
              icon={
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              }
            />

            <div className="grid sm:grid-cols-2 gap-3">
              <AccessibleButton
                onClick={() => window.open(`/profile/${profile.walletAddress}`, '_blank')}
                variant="outline"
                className="lab-button-outline px-4 py-3 justify-between"
                ariaLabel="View your public profile in a new tab"
              >
                <span>View Public Profile</span>
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                </svg>
              </AccessibleButton>

              <AccessibleButton
                onClick={() => setShowResetModal(true)}
                variant="outline"
                className="lab-button-outline px-4 py-3 justify-between text-[#FFB800] border-[#FFB800] hover:bg-[#FFB800] hover:text-[var(--lux-text)]"
                ariaLabel="Reset your profile to default settings"
              >
                <span>Reset Profile</span>
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
              </AccessibleButton>
            </div>
          </div>

        </motion.div>
      </ResponsiveContainer>

      {/* Modals */}
      <AvatarEditorModal
        isOpen={showAvatarEditor}
        onClose={() => setShowAvatarEditor(false)}
        onSelectNFT={handleNFTAvatarSelect}
        onUploadSuccess={handleCustomAvatarUpload}
        walletAddress={wallet || ''}
        currentAvatarId={getCurrentAvatarId()}
      />

      <ProfileResetModal
        isOpen={showResetModal}
        onClose={() => setShowResetModal(false)}
        onConfirm={async () => {
          setShowResetModal(false)
          setSuccessMessage('Profile reset successfully!')
        }}
      />
    </div>
  )
}
