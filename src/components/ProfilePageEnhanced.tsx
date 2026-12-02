// gm.clonex.wtf — Profile (v4.0.0, Phoenix redesign)
//
// A character sheet rather than a settings form: the holder's PFP clone,
// name and holdings on the left; identity, look, connections, vaults and
// privacy as quiet ink panels on the right. Runs on the signed-in ink stage
// (theme/gm-stage.css) with the shared --gma-* account tokens.
//
// Data and API calls are unchanged from v3.7: GET/PUT /api/user/profile,
// /api/user/profile/check-username, avatarService, SocialConnections and
// WarmDelegation. Removed: the dark-mode toggle (signed-in GM is always ink),
// the Murakami Drip toggle (its effect was already disabled), "View Public
// Profile" (linked to a route that does not exist) and "Reset Profile" (its
// confirm never called the API).

import React, { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useGmAuth } from '../hooks/useGmAuth'
import { useDNAThemes } from '../hooks/useDNAThemes'
import { DNA_THEMES } from '../theme/dna'
import { DNAIcon } from '../embed/assets/dnaIcon'
import { AvatarEditorModal } from './profile/AvatarEditorModal'
import { SocialConnections } from './profile/SocialConnections'
import { WarmDelegation } from './profile/WarmDelegation'
import { avatarService, NFTAvatar } from '../services/avatarService'
import { runtimeUrl, CLONEX_CONTRACT } from '../utils/runtime'
import { itemName } from '../utils/nftLabel'

const API = 'https://api.clonex.wtf'

interface UserProfile {
  walletAddress: string
  displayName: string | null
  bio: string | null
  avatar: {
    url: string | null
    type: 'nft' | 'uploaded' | 'default'
    nftDetails?: { contract: string; tokenId: string; collection: string }
  }
  social: {
    discord?: { verified: boolean; username: string | null; verifiedAt: string | null }
    x?: { verified: boolean; username: string | null; verifiedAt: string | null }
    email?: { address: string | null; verified: boolean; verifiedAt: string | null }
    website?: { url: string | null }
    youtube?: { url: string | null }
    instagram?: { username: string | null; verified?: boolean }
  }
  privacy: { profilePublic: boolean; showNfts: boolean; showWallet: boolean }
  gmPoints: { total: number; lastClaimed: string | null; totalClaims: number; canClaim: boolean }
  createdAt: string
  updatedAt: string
}

type Privacy = UserProfile['privacy']

const SECTIONS = [
  { id: 'identity', label: 'Identity' },
  { id: 'look', label: 'Look' },
  { id: 'connections', label: 'Connections' },
  { id: 'vaults', label: 'Vaults' },
  { id: 'privacy', label: 'Privacy' },
] as const

const PRIVACY_ROWS: Array<{ key: keyof Privacy; label: string; description: string }> = [
  { key: 'profilePublic', label: 'Public profile', description: 'Other holders and apps can see your name, PFP and bio.' },
  { key: 'showNfts', label: 'Show characters', description: 'List your CloneX and Animus on your public profile.' },
  { key: 'showWallet', label: 'Show wallet address', description: 'Show the full address instead of a shortened one.' },
]

const short = (addr: string) => `${addr.slice(0, 6)}…${addr.slice(-4)}`

export const ProfilePage: React.FC = () => {
  const { wallet, isAuthenticated, nftData, user: gmUser, refreshSession } = useGmAuth()
  const { activeDNA, availableDNA, setActiveDNA, refreshOwnedDNA } = useDNAThemes()

  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState<null | 'identity' | 'privacy' | 'avatar'>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const [displayName, setDisplayName] = useState('')
  const [bio, setBio] = useState('')
  const [privacy, setPrivacy] = useState<Privacy>({ profilePublic: true, showNfts: true, showWallet: false })

  const [isEditingName, setIsEditingName] = useState(false)
  const [usernameAvailable, setUsernameAvailable] = useState<boolean | null>(null)
  const [usernameCheckMsg, setUsernameCheckMsg] = useState('')
  const [checkingUsername, setCheckingUsername] = useState(false)
  const [usernameChangeInfo, setUsernameChangeInfo] = useState({ remainingChanges: 2, maxChangesPerDay: 2 })
  const usernameCheckTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [showAvatarEditor, setShowAvatarEditor] = useState(false)
  const [copied, setCopied] = useState(false)

  const flash = (msg: string) => {
    setNotice(msg)
    window.setTimeout(() => setNotice(null), 3000)
  }

  // Keep the PFP in step with the session (popover and profile share it)
  useEffect(() => {
    const url = gmUser?.avatar?.url
    if (url && profile && url !== profile.avatar?.url) {
      setProfile((prev) => (prev ? { ...prev, avatar: { ...prev.avatar, url } } : prev))
    }
  }, [gmUser?.avatar?.url])

  useEffect(() => {
    if (!isAuthenticated || !wallet) {
      setError('Please sign in to view your profile')
      setLoading(false)
      return
    }
    fetchProfile()
  }, [isAuthenticated, wallet])

  const fetchProfile = async () => {
    try {
      setLoading((l) => l && !profile)
      setError(null)
      const response = await fetch(`${API}/api/user/profile`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
      })
      if (!response.ok) throw new Error(`Failed to load profile: ${response.statusText}`)
      const data = await response.json()
      if (data.success && data.profile) {
        const p: UserProfile = {
          ...data.profile,
          social: data.profile.social || {},
          privacy: data.profile.privacy || { profilePublic: true, showNfts: true, showWallet: false },
          gmPoints: data.profile.gmPoints || { total: 0, lastClaimed: null, totalClaims: 0, canClaim: false },
          avatar: data.profile.avatar || { url: null, type: 'default' },
        }
        setProfile(p)
        setDisplayName(p.displayName || '')
        setBio(p.bio || '')
        setIsEditingName(!p.displayName)
        if (data.profile.usernameChangeInfo) {
          setUsernameChangeInfo({
            remainingChanges: data.profile.usernameChangeInfo.remainingChanges ?? 2,
            maxChangesPerDay: data.profile.usernameChangeInfo.maxChangesPerDay ?? 2,
          })
        }
        setPrivacy(p.privacy)
        refreshSession()
        if (nftData?.nfts?.length) {
          refreshOwnedDNA(nftData.nfts.map((nft: any) => ({ collection: nft.collection, metadata: nft.traits || {} })))
        }
      }
    } catch (err: any) {
      setError(err.message)
      console.error('Profile fetch error:', err)
    } finally {
      setLoading(false)
    }
  }

  const checkUsernameAvailability = (name: string) => {
    if (usernameCheckTimeout.current) clearTimeout(usernameCheckTimeout.current)
    const trimmed = name.trim()
    if (!trimmed || trimmed === profile?.displayName) {
      setUsernameAvailable(null)
      setUsernameCheckMsg('')
      setCheckingUsername(false)
      return
    }
    if (trimmed.length < 3) { setUsernameAvailable(false); setUsernameCheckMsg('At least 3 characters'); return }
    if (trimmed.length > 30) { setUsernameAvailable(false); setUsernameCheckMsg('30 characters or fewer'); return }
    if (!/^[a-zA-Z0-9_\- ]+$/.test(trimmed)) {
      setUsernameAvailable(false)
      setUsernameCheckMsg('Letters, numbers, spaces, hyphens and underscores only')
      return
    }
    setCheckingUsername(true)
    setUsernameAvailable(null)
    setUsernameCheckMsg('Checking…')
    usernameCheckTimeout.current = setTimeout(async () => {
      try {
        const response = await fetch(
          `${API}/api/user/profile/check-username?name=${encodeURIComponent(trimmed)}`,
          { credentials: 'include' },
        )
        const data = await response.json()
        if (data.success) {
          setUsernameAvailable(data.available)
          setUsernameCheckMsg(data.available ? 'Available' : data.reason || 'Name is taken')
        }
      } catch {
        setUsernameCheckMsg('')
        setUsernameAvailable(null)
      } finally {
        setCheckingUsername(false)
      }
    }, 500)
  }

  const saveIdentity = async () => {
    try {
      const nameChanged = displayName.trim() !== (profile?.displayName || '')
      if (nameChanged && usernameAvailable === false) {
        setError(usernameCheckMsg || 'Please choose an available username')
        return
      }
      setSaving('identity')
      setError(null)
      const response = await fetch(`${API}/api/user/profile`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ displayName: displayName.trim() || null, bio: bio.trim() || null }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || `Failed to update profile: ${response.statusText}`)
      if (data.success && data.profile) {
        setProfile((prev) => ({ ...(prev as UserProfile), ...data.profile }))
        setIsEditingName(false)
        setUsernameAvailable(null)
        setUsernameCheckMsg('')
        if (data.profile.usernameChangeInfo) {
          setUsernameChangeInfo({
            remainingChanges: data.profile.usernameChangeInfo.remainingChanges ?? 2,
            maxChangesPerDay: data.profile.usernameChangeInfo.maxChangesPerDay ?? 2,
          })
        }
        refreshSession()
        flash('Identity saved')
      }
    } catch (err: any) {
      setError(err.message)
    } finally {
      setSaving(null)
    }
  }

  const savePrivacy = async () => {
    try {
      setSaving('privacy')
      setError(null)
      const response = await fetch(`${API}/api/user/profile`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ privacy }),
      })
      if (!response.ok) throw new Error(`Failed to update privacy: ${response.statusText}`)
      const data = await response.json()
      if (data.success && data.profile) {
        setProfile((prev) => ({ ...(prev as UserProfile), ...data.profile }))
        flash('Privacy saved')
      }
    } catch (err: any) {
      setError(err.message)
    } finally {
      setSaving(null)
    }
  }

  const handleNFTAvatarSelect = async (nft: NFTAvatar) => {
    try {
      setSaving('avatar')
      setError(null)
      const response = await avatarService.setNFTAvatar(nft)
      if (response.success && response.profile) {
        setProfile((prev) => (prev ? { ...prev, avatar: response.profile.avatar } : prev))
        await fetchProfile()
        flash('PFP updated')
      }
    } catch (err: any) {
      setError(err.message || 'Failed to update PFP')
    } finally {
      setSaving(null)
    }
  }

  const handleCustomAvatarUpload = async () => {
    try {
      await fetchProfile()
      flash('PFP uploaded')
    } catch (err: any) {
      setError(err.message || 'Failed to refresh after upload')
    }
  }

  const copyWallet = async () => {
    if (!profile) return
    try {
      await navigator.clipboard.writeText(profile.walletAddress)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch { /* clipboard blocked */ }
  }

  if (loading) {
    return (
      <div className="gm-profile gm-profile--state" role="status">
        <span className="gm-desktop__pulse" /> <span className="gma-caption">Loading profile</span>
      </div>
    )
  }

  if (error && !profile) {
    return (
      <div className="gm-profile gm-profile--state">
        <div className="gma-panel gm-empty" style={{ maxWidth: 480 }}>
          <span>{error}</span>
          <button type="button" className="gma-btn" onClick={fetchProfile}>Try again</button>
        </div>
      </div>
    )
  }

  if (!profile) return null

  // ── Derived ────────────────────────────────────────────────────────
  const colls = nftData?.collections || {}
  const breakdown = nftData?.breakdown
  const holdings = (['clonex', 'animus'] as const).map((slug) => ({
    slug,
    label: slug === 'clonex' ? 'CloneX' : 'Animus',
    count: colls[slug] || 0,
    owned: breakdown?.owned?.[slug] ?? colls[slug] ?? 0,
    delegated: breakdown?.delegated?.[slug] ?? 0,
  }))

  const pfp = profile.avatar
  // The PFP record only has the token id; take the clone's name from holdings.
  const pfpName = (d: { contract: string; tokenId: string; collection: string }) => {
    const held = nftData?.nfts?.find(
      (n) => n.contract?.toLowerCase() === d.contract?.toLowerCase() && String(n.tokenId) === String(d.tokenId),
    )
    return itemName({ name: held?.name, collection: d.collection, tokenId: d.tokenId })
  }
  const pfpLabel =
    pfp.type === 'nft' && pfp.nftDetails
      ? pfpName(pfp.nftDetails)
      : pfp.type === 'uploaded'
        ? 'Uploaded image'
        : 'No PFP set'
  const pfpIsCloneX =
    pfp.type === 'nft' &&
    !!pfp.nftDetails &&
    (pfp.nftDetails.contract?.toLowerCase() === CLONEX_CONTRACT || /clonex/i.test(pfp.nftDetails.collection))
  // Runtime for the PFP clone, else the first CloneX the wallet holds
  const firstCloneX = nftData?.nfts?.find((n) => n.collection === 'clonex')
  const runtimeToken = pfpIsCloneX ? pfp.nftDetails!.tokenId : firstCloneX?.tokenId

  const steps = [
    { done: !!profile.displayName, label: 'Choose a username', href: '#identity' },
    { done: pfp.type !== 'default', label: 'Set a PFP', action: () => setShowAvatarEditor(true) },
    { done: !!profile.bio, label: 'Write a bio', href: '#identity' },
    { done: !!profile.social.discord?.verified, label: 'Verify Discord', href: '#connections' },
    { done: !!profile.social.x?.verified, label: 'Verify X', href: '#connections' },
    { done: !!profile.social.email?.verified, label: 'Verify email', href: '#connections' },
    {
      done: !!(profile.social.website?.url || profile.social.youtube?.url || profile.social.instagram?.username),
      label: 'Add a link',
      href: '#connections',
    },
    { done: !!activeDNA, label: 'Pick a DNA look', href: '#look' },
  ]
  const doneCount = steps.filter((s) => s.done).length
  const completion = Math.round((doneCount / steps.length) * 100)
  const nextStep = steps.find((s) => !s.done)

  const nameDirty = displayName.trim() !== (profile.displayName || '')
  const identityDirty = nameDirty || bio.trim() !== (profile.bio || '')
  const privacyDirty = PRIVACY_ROWS.some((r) => privacy[r.key] !== profile.privacy[r.key])

  return (
    <div className="gm-profile">
      {/* ── Character card ── */}
      <aside className="gm-profile__card" aria-label="Your character card">
        <div className="gma-panel gm-pcard">
          <div className="gm-pcard__pfp">
            {pfp.url ? (
              <img src={pfp.url} alt={`Your PFP: ${pfpLabel}`} />
            ) : (
              <DNAIcon width={48} height={48} />
            )}
            <button type="button" className="gm-pcard__pfp-btn" onClick={() => setShowAvatarEditor(true)}>
              {saving === 'avatar' ? 'Saving…' : 'Change PFP'}
            </button>
          </div>

          <div className="gm-pcard__id">
            <span className="gma-caption">{pfpLabel}</span>
            <h1 className="gm-pcard__name">{profile.displayName || 'Unnamed clone'}</h1>
            <button type="button" className="gm-pcard__wallet" onClick={copyWallet} title="Copy wallet address">
              {short(profile.walletAddress)}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
            {profile.bio && <p className="gm-pcard__bio">{profile.bio}</p>}
          </div>

          <div className="gm-pcard__traits">
            {holdings.map((h) => (
              <Link key={h.slug} to={`/collections?c=${h.slug}`} className="gma-trait gm-pcard__trait">
                <span className="gma-caption">{h.label}</span>
                <span className="gm-pcard__trait-n">{h.count}</span>
                <span className="gm-pcard__trait-split">
                  <b>{h.owned}</b> owned{h.delegated > 0 ? ` · ${h.delegated} delegated` : ''}
                </span>
              </Link>
            ))}
            {profile.gmPoints.total > 0 && (
              <div className="gma-trait gm-pcard__trait">
                <span className="gma-caption">GM points</span>
                <span className="gm-pcard__trait-n">{profile.gmPoints.total}</span>
                <span className="gm-pcard__trait-split">{profile.gmPoints.totalClaims} check-ins</span>
              </div>
            )}
          </div>

          <div className="gm-pcard__actions">
            {runtimeToken && (
              <a
                className="gma-btn gma-btn--primary"
                href={runtimeUrl(runtimeToken)}
                target="_blank"
                rel="noopener noreferrer"
              >
                {pfpIsCloneX ? 'Open your PFP clone in Runtime' : 'Open in Runtime'}
              </a>
            )}
            <Link className="gma-btn" to="/collections">My collection</Link>
          </div>

          <div className="gm-pcard__progress">
            <div className="gm-pcard__progress-head">
              <span className="gma-caption">Profile</span>
              <span className="gma-caption">{doneCount}/{steps.length}</span>
            </div>
            <div className="gm-meter" role="progressbar" aria-valuenow={completion} aria-valuemin={0} aria-valuemax={100} aria-label="Profile completion">
              <span style={{ width: `${completion}%` }} />
            </div>
            {nextStep && (
              <p className="gm-pcard__next">
                Next:{' '}
                {nextStep.href ? (
                  <a href={nextStep.href}>{nextStep.label}</a>
                ) : (
                  <button type="button" onClick={nextStep.action}>{nextStep.label}</button>
                )}
              </p>
            )}
          </div>
        </div>
      </aside>

      {/* ── Settings ── */}
      <div className="gm-profile__main">
        <nav className="gm-profile__rail" aria-label="Profile sections">
          {SECTIONS.map((s) => (
            <a key={s.id} href={`#${s.id}`}>{s.label}</a>
          ))}
        </nav>

        <div aria-live="polite" className="gm-profile__live">
          {notice && <p className="gm-toast gm-toast--ok">{notice}</p>}
          {error && profile && (
            <p className="gm-toast gm-toast--err">
              {error}
              <button type="button" onClick={() => setError(null)} aria-label="Dismiss">×</button>
            </p>
          )}
        </div>

        {/* Identity */}
        <section id="identity" className="gma-panel gm-psec" aria-labelledby="identity-h">
          <header className="gm-psec__head">
            <h2 id="identity-h" className="gm-psec__title">Identity</h2>
            <p className="gm-psec__desc">How you appear across clonex.wtf and in apps you sign in to.</p>
          </header>

          <div className="gm-field">
            <div className="gm-field__label">
              <label htmlFor="displayName" className="gma-caption">Username</label>
              <span className="gma-caption">
                {usernameChangeInfo.remainingChanges} of {usernameChangeInfo.maxChangesPerDay} changes left today
              </span>
            </div>
            {isEditingName ? (
              <>
                <input
                  id="displayName"
                  className="gm-input"
                  type="text"
                  value={displayName}
                  onChange={(e) => { setDisplayName(e.target.value); checkUsernameAvailability(e.target.value) }}
                  maxLength={30}
                  placeholder="Choose a unique username"
                  aria-describedby="displayName-help"
                  aria-invalid={usernameAvailable === false}
                />
                <div className="gm-field__help" id="displayName-help">
                  <span className={usernameAvailable === true ? 'is-ok' : usernameAvailable === false ? 'is-err' : ''}>
                    {usernameCheckMsg || 'Letters, numbers, spaces, hyphens and underscores'}
                  </span>
                  <span>{displayName.length}/30</span>
                </div>
                {profile.displayName && (
                  <button
                    type="button"
                    className="gm-link"
                    onClick={() => {
                      setIsEditingName(false)
                      setDisplayName(profile.displayName || '')
                      setUsernameAvailable(null)
                      setUsernameCheckMsg('')
                    }}
                  >
                    Keep {profile.displayName}
                  </button>
                )}
              </>
            ) : (
              <div className="gm-locked">
                <span className="gm-locked__value">{profile.displayName}</span>
                <button
                  type="button"
                  className="gma-btn"
                  onClick={() => {
                    if (usernameChangeInfo.remainingChanges <= 0) {
                      setError('You can change your username twice every 24 hours')
                      return
                    }
                    setIsEditingName(true)
                  }}
                >
                  Change
                </button>
              </div>
            )}
          </div>

          <div className="gm-field">
            <div className="gm-field__label">
              <label htmlFor="bio" className="gma-caption">Bio</label>
              <span className="gma-caption">{bio.length}/500</span>
            </div>
            <textarea
              id="bio"
              className="gm-input"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              maxLength={500}
              rows={3}
              placeholder="A line about you or your clones"
            />
          </div>

          <footer className="gm-psec__foot">
            <span className="gma-caption">{identityDirty ? 'Unsaved changes' : 'Saved'}</span>
            <button
              type="button"
              className="gma-btn gma-btn--primary"
              onClick={saveIdentity}
              disabled={!identityDirty || saving === 'identity' || (isEditingName && displayName.trim().length > 0 && usernameAvailable === false)}
            >
              {saving === 'identity' ? 'Saving…' : 'Save identity'}
            </button>
          </footer>
        </section>

        {/* Look */}
        <section id="look" className="gma-panel gm-psec" aria-labelledby="look-h">
          <header className="gm-psec__head">
            <h2 id="look-h" className="gm-psec__title">Look</h2>
            <p className="gm-psec__desc">Your DNA sets the accent across GM and your account menu. Only DNA you hold is listed.</p>
          </header>
          {availableDNA && availableDNA.length > 0 ? (
            <div className="gm-dna" role="radiogroup" aria-label="DNA look">
              {availableDNA.map((dnaType) => {
                const theme = DNA_THEMES[dnaType]
                const active = activeDNA === dnaType
                return (
                  <button
                    key={dnaType}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    className={`gma-trait gm-dna__opt${active ? ' is-active' : ''}`}
                    onClick={() => setActiveDNA(dnaType)}
                    style={{ ['--dna' as any]: theme?.accent }}
                  >
                    <img src={theme?.icon} alt="" />
                    <span className="gm-dna__name">{theme?.name || dnaType}</span>
                    <span className="gma-caption">{active ? 'Active' : 'Use'}</span>
                  </button>
                )
              })}
            </div>
          ) : (
            <p className="gm-psec__empty">No DNA found yet. It appears here once your holdings load.</p>
          )}
        </section>

        {/* Connections */}
        <section id="connections" className="gma-panel gm-psec" aria-labelledby="connections-h">
          <header className="gm-psec__head">
            <h2 id="connections-h" className="gm-psec__title">Connections</h2>
            <p className="gm-psec__desc">Verified accounts and links shown with your profile.</p>
          </header>
          <div className="gm-embed">
            <SocialConnections connections={profile.social as any} onConnectionChange={fetchProfile} />
          </div>
        </section>

        {/* Vaults */}
        <section id="vaults" className="gma-panel gm-psec" aria-labelledby="vaults-h">
          <header className="gm-psec__head">
            <h2 id="vaults-h" className="gm-psec__title">Vaults</h2>
            <p className="gm-psec__desc">Cold wallets delegated to this one. Their clones count as yours here without moving them.</p>
          </header>
          <div className="gm-embed">
            <WarmDelegation onDelegationChange={fetchProfile} />
          </div>
        </section>

        {/* Privacy */}
        <section id="privacy" className="gma-panel gm-psec" aria-labelledby="privacy-h">
          <header className="gm-psec__head">
            <h2 id="privacy-h" className="gm-psec__title">Privacy</h2>
          </header>
          <div className="gm-rows">
            {PRIVACY_ROWS.map((row) => (
              <label key={row.key} className="gm-row">
                <span>
                  <span className="gm-row__label">{row.label}</span>
                  <span className="gm-row__desc">{row.description}</span>
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  className="gm-switch"
                  checked={privacy[row.key]}
                  onChange={(e) => setPrivacy({ ...privacy, [row.key]: e.target.checked })}
                />
              </label>
            ))}
          </div>
          <footer className="gm-psec__foot">
            <span className="gma-caption">{privacyDirty ? 'Unsaved changes' : 'Saved'}</span>
            <button
              type="button"
              className="gma-btn gma-btn--primary"
              onClick={savePrivacy}
              disabled={!privacyDirty || saving === 'privacy'}
            >
              {saving === 'privacy' ? 'Saving…' : 'Save privacy'}
            </button>
          </footer>
        </section>

        <p className="gm-profile__foot gma-caption">
          Member since {new Date(profile.createdAt).toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}
        </p>
      </div>

      <AvatarEditorModal
        isOpen={showAvatarEditor}
        onClose={() => setShowAvatarEditor(false)}
        onSelectNFT={handleNFTAvatarSelect}
        onUploadSuccess={handleCustomAvatarUpload}
        walletAddress={wallet || ''}
        currentAvatarId={
          pfp.type === 'nft' && pfp.nftDetails ? `${pfp.nftDetails.contract}-${pfp.nftDetails.tokenId}` : undefined
        }
      />
    </div>
  )
}

export const ProfilePageEnhanced = ProfilePage
export default ProfilePage
