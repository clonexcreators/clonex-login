// CloneX Universal Login - Social Connections Component (Phase 3.0)
// Supports: Discord (OAuth), X/Twitter (OAuth), Email (OTP verified),
// Website, YouTube, Instagram (self-reported links)
import React, { useState } from 'react'
import {
  socialService,
  SocialPlatform,
  SocialConnections as SocialConnectionsData
} from '../../services/socialService'

interface SocialConnectionsProps {
  connections: SocialConnectionsData
  onConnectionChange: () => void
}

// ─── Icons ───────────────────────────────────────────────────────

const CheckIcon = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
  </svg>
)

const LinkIcon = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
  </svg>
)

const SpinnerIcon = () => (
  <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
  </svg>
)

// ─── Component ───────────────────────────────────────────────────

export const SocialConnections: React.FC<SocialConnectionsProps> = ({
  connections,
  onConnectionChange
}) => {
  const [connecting, setConnecting] = useState<SocialPlatform | null>(null)
  const [disconnecting, setDisconnecting] = useState<SocialPlatform | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  // Social link form state
  const [website, setWebsite] = useState(connections.website?.url || '')
  const [youtube, setYoutube] = useState(connections.youtube?.url || '')
  const [instagram, setInstagram] = useState(connections.instagram?.username || '')
  const [savingLinks, setSavingLinks] = useState(false)

  // Email OTP state
  const [emailInput, setEmailInput] = useState(connections.email?.address || '')
  const [otpSent, setOtpSent] = useState(false)
  const [otpCode, setOtpCode] = useState('')
  const [sendingOtp, setSendingOtp] = useState(false)
  const [verifyingOtp, setVerifyingOtp] = useState(false)

  // ─── OAuth Handlers ──────────────────────────────────────────

  const handleConnect = async (platform: SocialPlatform) => {
    try {
      setConnecting(platform)
      setError(null)
      setSuccessMessage(null)

      const result = await socialService.initiateSocialOAuth(platform)
      if (!result.success || !result.authUrl) {
        throw new Error(result.error || 'Failed to initiate OAuth')
      }

      const popupResult = await socialService.openOAuthPopup(result.authUrl, platform)
      if (!popupResult.success) {
        throw new Error(popupResult.error || 'OAuth flow failed')
      }

      setSuccessMessage(`Successfully connected ${platform === 'discord' ? 'Discord' : 'X (Twitter)'}!`)
      setTimeout(() => setSuccessMessage(null), 3000)
      onConnectionChange()
    } catch (err: any) {
      setError(err.message || `Failed to connect ${platform}`)
    } finally {
      setConnecting(null)
    }
  }

  const handleDisconnect = async (platform: SocialPlatform) => {
    if (!window.confirm(`Are you sure you want to disconnect ${platform === 'discord' ? 'Discord' : 'X (Twitter)'}?`)) return

    try {
      setDisconnecting(platform)
      setError(null)
      const result = await socialService.disconnectSocialPlatform(platform)
      if (!result.success) throw new Error(result.error || 'Failed to disconnect')

      setSuccessMessage(result.message)
      setTimeout(() => setSuccessMessage(null), 3000)
      onConnectionChange()
    } catch (err: any) {
      setError(err.message || `Failed to disconnect ${platform}`)
    } finally {
      setDisconnecting(null)
    }
  }

  const isLoading = (platform: SocialPlatform) => connecting === platform || disconnecting === platform

  // ─── Social Links Handler ────────────────────────────────────

  const handleSaveLinks = async () => {
    try {
      setSavingLinks(true)
      setError(null)
      setSuccessMessage(null)

      const result = await socialService.saveSocialLinks({
        website: website.trim() || null,
        youtube: youtube.trim() || null,
        instagram: instagram.trim() || null
      })

      if (!result.success) throw new Error(result.error || 'Failed to save')

      setSuccessMessage('Social links saved!')
      setTimeout(() => setSuccessMessage(null), 3000)
      onConnectionChange()
    } catch (err: any) {
      setError(err.message || 'Failed to save social links')
    } finally {
      setSavingLinks(false)
    }
  }

  // ─── Email OTP Handlers ──────────────────────────────────────

  const handleSendOTP = async () => {
    const email = emailInput.trim()
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Please enter a valid email address')
      return
    }

    try {
      setSendingOtp(true)
      setError(null)
      setSuccessMessage(null)

      const result = await socialService.sendEmailOTP(email)
      if (!result.success) throw new Error(result.error || 'Failed to send code')

      setOtpSent(true)
      setSuccessMessage(`Verification code sent to ${email}`)
      setTimeout(() => setSuccessMessage(null), 5000)
    } catch (err: any) {
      setError(err.message || 'Failed to send verification code')
    } finally {
      setSendingOtp(false)
    }
  }

  const handleVerifyOTP = async () => {
    if (!otpCode || otpCode.length !== 6) {
      setError('Please enter the 6-digit verification code')
      return
    }

    try {
      setVerifyingOtp(true)
      setError(null)

      const result = await socialService.verifyEmailOTP(otpCode)
      if (!result.success) throw new Error(result.error || 'Verification failed')

      setOtpSent(false)
      setOtpCode('')
      setSuccessMessage('Email verified successfully!')
      setTimeout(() => setSuccessMessage(null), 3000)
      onConnectionChange()
    } catch (err: any) {
      setError(err.message || 'Failed to verify code')
    } finally {
      setVerifyingOtp(false)
    }
  }

  // ─── Render ──────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Messages */}
      {successMessage && (
        <div className="bg-green-50 border border-[var(--lux-border)] rounded-lg p-4 flex items-center gap-2">
          <svg className="w-5 h-5 text-green-600 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <p className="text-green-700 font-medium">{successMessage}</p>
        </div>
      )}
      {error && (
        <div className="bg-red-50 border border-[var(--lux-border)] rounded-lg p-4 flex items-center gap-2">
          <svg className="w-5 h-5 text-red-600 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <p className="text-red-700 font-medium">{error}</p>
        </div>
      )}

      {/* ═══════════════════════════════════════════════
          VERIFIED CONNECTIONS (OAuth)
          ═══════════════════════════════════════════════ */}
      <div>
        <h4 className="text-sm font-bold text-[#4A4A4A] uppercase tracking-wide mb-3">Verified Connections</h4>

        {/* Discord */}
        <div className="p-4 bg-gray-50 rounded-lg border-2 border-[var(--lux-border)] hover:border-indigo-200 transition-colors mb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-indigo-600 rounded-lg flex items-center justify-center">
                <svg className="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M20.317 4.37a19.791 19.791 0 00-4.885-1.515.074.074 0 00-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 00-5.487 0 12.64 12.64 0 00-.617-1.25.077.077 0 00-.079-.037A19.736 19.736 0 003.677 4.37a.07.07 0 00-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 00.031.057 19.9 19.9 0 005.993 3.03.078.078 0 00.084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 00-.041-.106 13.107 13.107 0 01-1.872-.892.077.077 0 01-.008-.128 10.2 10.2 0 00.372-.292.074.074 0 01.077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 01.078.01c.12.098.246.198.373.292a.077.077 0 01-.006.127 12.299 12.299 0 01-1.873.892.077.077 0 00-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 00.084.028 19.839 19.839 0 006.002-3.03.077.077 0 00.032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 00-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/>
                </svg>
              </div>
              <div>
                <p className="font-bold text-black text-sm">Discord</p>
                {connections.discord?.verified ? (
                  <div className="flex items-center gap-1.5 text-green-600 text-xs">
                    <CheckIcon />
                    <span className="font-medium">Verified</span>
                    <span className="text-[var(--lux-text-muted)]">·</span>
                    <span className="text-[var(--lux-text)] font-medium">{connections.discord.username}</span>
                  </div>
                ) : (
                  <p className="text-xs text-[var(--lux-text-muted)]">Not connected</p>
                )}
              </div>
            </div>
            <button
              onClick={() => connections.discord?.verified ? handleDisconnect('discord') : handleConnect('discord')}
              disabled={isLoading('discord')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
                connections.discord?.verified
                  ? 'bg-red-50 text-red-600 border-2 border-[var(--lux-border)] hover:bg-red-100'
                  : 'bg-indigo-600 text-white hover:bg-indigo-700'
              } disabled:opacity-50`}
            >
              {isLoading('discord') ? <SpinnerIcon /> : null}
              {connections.discord?.verified ? 'Disconnect' : 'Connect'}
            </button>
          </div>
        </div>

        {/* X / Twitter */}
        <div className="p-4 bg-gray-50 rounded-lg border-2 border-[var(--lux-border)] hover:border-[var(--lux-border)] transition-colors">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-black rounded-lg flex items-center justify-center">
                <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                </svg>
              </div>
              <div>
                <p className="font-bold text-black text-sm">X (Twitter)</p>
                {connections.x?.verified ? (
                  <div className="flex items-center gap-1.5 text-green-600 text-xs">
                    <CheckIcon />
                    <span className="font-medium">Verified</span>
                    <span className="text-[var(--lux-text-muted)]">·</span>
                    <span className="text-[var(--lux-text)] font-medium">@{connections.x.username}</span>
                  </div>
                ) : (
                  <p className="text-xs text-[var(--lux-text-muted)]">Not connected</p>
                )}
              </div>
            </div>
            <button
              onClick={() => connections.x?.verified ? handleDisconnect('x') : handleConnect('x')}
              disabled={isLoading('x')}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
                connections.x?.verified
                  ? 'bg-red-50 text-red-600 border-2 border-[var(--lux-border)] hover:bg-red-100'
                  : 'bg-black text-white hover:bg-gray-800'
              } disabled:opacity-50`}
            >
              {isLoading('x') ? <SpinnerIcon /> : null}
              {connections.x?.verified ? 'Disconnect' : 'Connect'}
            </button>
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════
          EMAIL VERIFICATION (OTP)
          ═══════════════════════════════════════════════ */}
      <div>
        <h4 className="text-sm font-bold text-[#4A4A4A] uppercase tracking-wide mb-3">Email Verification</h4>

        <div className="p-4 bg-gray-50 rounded-lg border-2 border-[var(--lux-border)]">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-amber-500 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            </div>
            <div>
              <p className="font-bold text-black text-sm">Email</p>
              {connections.email?.verified ? (
                <div className="flex items-center gap-1.5 text-green-600 text-xs">
                  <CheckIcon />
                  <span className="font-medium">Verified</span>
                  <span className="text-[var(--lux-text-muted)]">·</span>
                  <span className="text-[var(--lux-text)] font-medium">{connections.email.address}</span>
                </div>
              ) : connections.email?.address ? (
                <p className="text-xs text-amber-600 font-medium">Pending verification</p>
              ) : (
                <p className="text-xs text-[var(--lux-text-muted)]">Add your email for notifications and recovery</p>
              )}
            </div>
          </div>

          {/* Email input + verify flow */}
          {!connections.email?.verified && (
            <div className="space-y-3 pt-2">
              {!otpSent ? (
                <div className="flex gap-2">
                  <input
                    type="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="you@example.com"
                    className="flex-1 px-3 py-2 border-2 border-gray-300 rounded-lg text-sm focus:border-amber-500 focus:outline-none"
                  />
                  <button
                    onClick={handleSendOTP}
                    disabled={sendingOtp || !emailInput.trim()}
                    className="px-4 py-2 bg-amber-500 text-white rounded-lg text-xs font-bold hover:bg-amber-600 transition-all disabled:opacity-50 flex items-center gap-2"
                  >
                    {sendingOtp ? <SpinnerIcon /> : null}
                    Send Code
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs text-[var(--lux-text-muted)]">
                    Enter the 6-digit code sent to <strong>{emailInput}</strong>
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="000000"
                      maxLength={6}
                      className="w-32 px-3 py-2 border-2 border-gray-300 rounded-lg text-sm text-center font-mono tracking-widest focus:border-amber-500 focus:outline-none"
                    />
                    <button
                      onClick={handleVerifyOTP}
                      disabled={verifyingOtp || otpCode.length !== 6}
                      className="px-4 py-2 bg-green-600 text-white rounded-lg text-xs font-bold hover:bg-green-700 transition-all disabled:opacity-50 flex items-center gap-2"
                    >
                      {verifyingOtp ? <SpinnerIcon /> : null}
                      Verify
                    </button>
                    <button
                      onClick={() => { setOtpSent(false); setOtpCode('') }}
                      className="px-3 py-2 text-[var(--lux-text-muted)] text-xs hover:text-[var(--lux-text)]"
                    >
                      Cancel
                    </button>
                  </div>
                  <button
                    onClick={handleSendOTP}
                    disabled={sendingOtp}
                    className="text-xs text-amber-600 hover:text-amber-700 font-medium"
                  >
                    Resend code
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ═══════════════════════════════════════════════
          SOCIAL LINKS (Self-Reported)
          ═══════════════════════════════════════════════ */}
      <div>
        <h4 className="text-sm font-bold text-[#4A4A4A] uppercase tracking-wide mb-3">Social Links</h4>
        <p className="text-xs text-[var(--lux-text-muted)] mb-4">Add your website and social profiles. These will be displayed on your public profile.</p>

        <div className="space-y-3">
          {/* Website */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-500 rounded-lg flex items-center justify-center flex-shrink-0">
              <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" />
              </svg>
            </div>
            <div className="flex-1">
              <label className="block text-xs font-bold text-black mb-1">Website</label>
              <input
                type="url"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://yourwebsite.com"
                className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          {/* YouTube */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-red-600 rounded-lg flex items-center justify-center flex-shrink-0">
              <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 24 24">
                <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
              </svg>
            </div>
            <div className="flex-1">
              <label className="block text-xs font-bold text-black mb-1">YouTube Channel</label>
              <input
                type="url"
                value={youtube}
                onChange={(e) => setYoutube(e.target.value)}
                placeholder="https://youtube.com/@yourchannel"
                className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg text-sm focus:border-[var(--lux-border)] focus:outline-none"
              />
            </div>
          </div>

          {/* Instagram */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[var(--lux-accent)] rounded-lg flex items-center justify-center flex-shrink-0">
              <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/>
              </svg>
            </div>
            <div className="flex-1">
              <label className="block text-xs font-bold text-black mb-1">Instagram</label>
              <input
                type="text"
                value={instagram}
                onChange={(e) => setInstagram(e.target.value.replace(/^@/, ''))}
                placeholder="yourhandle"
                className="w-full px-3 py-2 border-2 border-gray-300 rounded-lg text-sm focus:border-pink-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Save Button */}
          <div className="flex justify-end pt-2">
            <button
              onClick={handleSaveLinks}
              disabled={savingLinks}
              className="px-6 py-2 bg-[var(--accent)] text-[var(--accent-contrast)] rounded-lg text-sm font-bold hover:brightness-110 transition-all disabled:opacity-50 flex items-center gap-2 border border-[var(--lux-border)]"
            >
              {savingLinks ? <SpinnerIcon /> : <LinkIcon />}
              Save Links
            </button>
          </div>
        </div>
      </div>

      {/* Info Box */}
      <div className="bg-blue-50 border-2 border-blue-200 rounded-lg p-4">
        <div className="flex gap-3">
          <svg className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <div>
            <h4 className="text-sm font-semibold text-blue-900 mb-1">About social connections</h4>
            <p className="text-xs text-blue-800">
              Discord and X are verified via OAuth — your credentials are never stored.
              Email is verified with a one-time code. Website, YouTube, and Instagram are
              self-reported links displayed on your public profile.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
