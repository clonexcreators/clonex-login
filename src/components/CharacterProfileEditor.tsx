// CharacterProfileEditor — edit a token's character profile (name, story,
// archetype, visibility) via /api/nft-profile/:contract/:tokenId.
// Ownership is enforced server-side (/can-edit). Opened lazily from
// MyCollectionPage ("Edit Profile").
//
// Recovered 2026-12-01 from the production build deployed 2026-06-11
// (assets/chunks/CharacterProfileEditor-CbQjtriu.js); the original source
// file was never committed.
import React, { useCallback, useEffect, useState } from 'react';

const API_BASE = 'https://api.clonex.wtf';

type ProfileMode = 'avatar' | 'autonomous' | 'blended';

const PROFILE_MODES: Record<ProfileMode, { label: string; desc: string }> = {
  avatar: {
    label: 'Avatar',
    desc: 'Your identity. This profile stays with your wallet — if you sell the clone, the profile goes with you.',
  },
  autonomous: {
    label: 'Autonomous',
    desc: "The clone's soul. This profile stays with the token — if sold, the new owner inherits it.",
  },
  blended: {
    label: 'Blended',
    desc: 'Owner + soul merged. Stays with the token on sale, blends your input with the autonomous personality.',
  },
};

export interface CharacterProfileForm {
  profile_mode: ProfileMode;
  name: string;
  alias: string;
  bio: string;
  backstory: string;
  origin_story: string;
  archetype: string;
  faction: string;
  narrative_voice: string;
  location: string;
  is_public: boolean;
}

export interface CharacterProfileEditorProps {
  isOpen: boolean;
  onClose: () => void;
  contract: string;
  tokenId: string;
  cloneName?: string;
  imageUrl?: string;
}

export const CharacterProfileEditor: React.FC<CharacterProfileEditorProps> = ({
  isOpen,
  onClose,
  contract,
  tokenId,
  cloneName,
  imageUrl,
}) => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [canEdit, setCanEdit] = useState(false);
  const [denyReason, setDenyReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [form, setForm] = useState<CharacterProfileForm>({
    profile_mode: 'autonomous',
    name: '',
    alias: '',
    bio: '',
    backstory: '',
    origin_story: '',
    archetype: '',
    faction: '',
    narrative_voice: '',
    location: '',
    is_public: true,
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [profileRes, editRes] = await Promise.all([
        fetch(`${API_BASE}/api/nft-profile/${contract}/${tokenId}/profile`, { credentials: 'include' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
        fetch(`${API_BASE}/api/nft-profile/${contract}/${tokenId}/can-edit`, { credentials: 'include' })
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ]);
      if (editRes) {
        setCanEdit(editRes.canEdit);
        setDenyReason(editRes.reason || '');
      }
      if (profileRes?.profile) {
        const p = profileRes.profile;
        setForm({
          profile_mode: p.profile_mode || 'autonomous',
          name: p.name || '',
          alias: p.alias || '',
          bio: p.bio || '',
          backstory: p.backstory || '',
          origin_story: p.origin_story || '',
          archetype: p.archetype || '',
          faction: p.faction || '',
          narrative_voice: p.narrative_voice || '',
          location: p.location || '',
          is_public: p.is_public !== false,
        });
      }
    } catch {
      setError('Failed to load profile');
    } finally {
      setLoading(false);
    }
  }, [contract, tokenId]);

  useEffect(() => {
    if (isOpen) load();
  }, [isOpen, load]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  const set = <K extends keyof CharacterProfileForm>(key: K, value: CharacterProfileForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const res = await fetch(`${API_BASE}/api/nft-profile/${contract}/${tokenId}/profile`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (data?.success) {
        setSaved(true);
        setTimeout(() => setSaved(false), 3000);
      } else {
        setError(data?.error || 'Failed to save');
      }
    } catch {
      setError('Failed to save profile');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;
  const s = styles;

  return (
    <div style={s.backdrop} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div style={s.panel} role="dialog" aria-modal="true">
        {loading ? (
          <div style={s.center}>
            <div style={s.spinner} />
            <span style={{ color: 'var(--lux-text-muted, #888)', fontSize: '13px' }}>Loading profile...</span>
          </div>
        ) : canEdit ? (
          <>
            <div style={s.header}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                {imageUrl && <img src={imageUrl} alt="" style={s.thumb} />}
                <div>
                  <h2 style={{ fontSize: '15px', fontWeight: 600, letterSpacing: '0.01em' }}>
                    {cloneName || `Token #${tokenId}`}
                  </h2>
                  <span style={{ fontSize: '10px', color: 'var(--lux-text-muted, #888)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                    Character Profile
                  </span>
                </div>
              </div>
              <button onClick={onClose} style={s.closeBtn} aria-label="Close">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M18 6L6 18M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div style={s.content}>
              <fieldset style={s.section}>
                <legend style={s.legend}>Profile Mode</legend>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {(Object.keys(PROFILE_MODES) as ProfileMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      style={{ ...s.modeBtn, ...(form.profile_mode === mode ? s.modeBtnActive : {}) }}
                      onClick={() => set('profile_mode', mode)}
                    >
                      <span style={{ fontSize: '12px', fontWeight: 600 }}>{PROFILE_MODES[mode].label}</span>
                      <span style={{ fontSize: '11px', color: 'var(--lux-text-muted, #888)', lineHeight: 1.4 }}>
                        {PROFILE_MODES[mode].desc}
                      </span>
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset style={s.section}>
                <legend style={s.legend}>Identity</legend>
                <div style={s.grid}>
                  <label style={s.field}>
                    <span style={s.label}>Name</span>
                    <input style={s.input} value={form.name || ''} onChange={(e) => set('name', e.target.value)} placeholder="Character name" maxLength={100} />
                  </label>
                  <label style={s.field}>
                    <span style={s.label}>Alias</span>
                    <input style={s.input} value={form.alias || ''} onChange={(e) => set('alias', e.target.value)} placeholder="Known as..." maxLength={100} />
                  </label>
                  <label style={s.field}>
                    <span style={s.label}>Archetype</span>
                    <input style={s.input} value={form.archetype || ''} onChange={(e) => set('archetype', e.target.value)} placeholder="e.g. Warrior, Strategist" maxLength={50} />
                  </label>
                  <label style={s.field}>
                    <span style={s.label}>Faction</span>
                    <input style={s.input} value={form.faction || ''} onChange={(e) => set('faction', e.target.value)} placeholder="e.g. Liandri Mining Corp" maxLength={100} />
                  </label>
                </div>
                <label style={s.field}>
                  <span style={s.label}>Location</span>
                  <input style={s.input} value={form.location || ''} onChange={(e) => set('location', e.target.value)} placeholder="Where are they based?" maxLength={200} />
                </label>
              </fieldset>

              <fieldset style={s.section}>
                <legend style={s.legend}>Bio &amp; Story</legend>
                <label style={s.field}>
                  <span style={s.label}>Bio</span>
                  <textarea style={{ ...s.input, ...s.textarea }} value={form.bio || ''} onChange={(e) => set('bio', e.target.value)} placeholder="Short public bio..." rows={3} />
                </label>
                <label style={s.field}>
                  <span style={s.label}>Backstory</span>
                  <textarea style={{ ...s.input, ...s.textarea }} value={form.backstory || ''} onChange={(e) => set('backstory', e.target.value)} placeholder="Origin, history, key events..." rows={4} />
                </label>
                <label style={s.field}>
                  <span style={s.label}>Origin Story</span>
                  <textarea style={{ ...s.input, ...s.textarea }} value={form.origin_story || ''} onChange={(e) => set('origin_story', e.target.value)} placeholder="How did they come to be?" rows={3} />
                </label>
                <label style={s.field}>
                  <span style={s.label}>Narrative Voice</span>
                  <textarea style={{ ...s.input, ...s.textarea }} value={form.narrative_voice || ''} onChange={(e) => set('narrative_voice', e.target.value)} placeholder="How do they speak? Tone, cadence..." rows={3} />
                </label>
              </fieldset>

              <fieldset style={s.section}>
                <legend style={s.legend}>Visibility</legend>
                <div
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer' }}
                  onClick={() => set('is_public', !form.is_public)}
                >
                  <div>
                    <span style={s.label}>Public Profile</span>
                    <span style={{ display: 'block', fontSize: '11px', color: 'var(--lux-text-muted, #888)', marginTop: 2 }}>
                      {form.is_public ? 'Anyone can view this profile' : 'Only you can see this profile'}
                    </span>
                  </div>
                  <div style={{ ...s.toggle, background: form.is_public ? 'var(--lux-text, #1a1a1a)' : 'var(--lux-border, #e0ddd6)' }}>
                    <div style={{ ...s.toggleKnob, transform: form.is_public ? 'translateX(20px)' : 'translateX(0)' }} />
                  </div>
                </div>
              </fieldset>
            </div>

            <div style={s.actions}>
              {error && <p style={{ fontSize: '12px', color: '#c53030', marginBottom: 8 }}>{error}</p>}
              {saved && <p style={{ fontSize: '12px', color: '#276749', marginBottom: 8 }}>Profile saved</p>}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button style={{ ...s.btn, ...s.btnSecondary }} onClick={onClose}>Cancel</button>
                <button style={{ ...s.btn, ...s.btnPrimary, opacity: saving ? 0.5 : 1 }} onClick={save} disabled={saving}>
                  {saving ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </div>
          </>
        ) : (
          <div style={s.center}>
            <h3 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '6px' }}>Cannot Edit</h3>
            <p style={{ fontSize: '13px', color: 'var(--lux-text-muted, #888)', maxWidth: 300, textAlign: 'center', lineHeight: 1.5 }}>
              {denyReason === 'not_nft_owner'
                ? 'You must own this NFT to edit its profile.'
                : denyReason === 'not_avatar_owner'
                  ? 'This profile is in Avatar mode and belongs to a different wallet.'
                  : "You don't have permission to edit this profile."}
            </p>
            <button onClick={onClose} style={{ ...s.btn, ...s.btnSecondary, marginTop: 16 }}>Close</button>
          </div>
        )}
      </div>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  backdrop: { position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 },
  panel: { background: 'var(--lux-bg, #F9F8F5)', borderRadius: 12, boxShadow: '0 24px 48px rgba(0,0,0,0.15)', width: '100%', maxWidth: 640, maxHeight: '90vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' },
  center: { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '48px 24px', gap: 12 },
  spinner: { width: 18, height: 18, border: '2px solid var(--lux-border, #e0ddd6)', borderTopColor: 'var(--lux-text, #1a1a1a)', borderRadius: '50%', animation: 'spin 0.6s linear infinite' },
  header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', borderBottom: '1px solid var(--lux-border, #e0ddd6)', flexShrink: 0 },
  thumb: { width: 40, height: 40, borderRadius: 6, objectFit: 'cover' },
  closeBtn: { background: 'none', border: 'none', cursor: 'pointer', padding: 8, color: 'var(--lux-text-muted, #888)' },
  content: { padding: '16px 20px', overflowY: 'auto', flex: 1 },
  section: { border: 'none', padding: 0, margin: '0 0 20px' },
  legend: { fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--lux-text-muted, #888)', marginBottom: 10, display: 'block', width: '100%' },
  grid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 },
  field: { display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 10 },
  label: { fontSize: 11, fontWeight: 500, letterSpacing: '0.02em', color: 'var(--lux-text, #1a1a1a)' },
  input: { width: '100%', padding: '8px 10px', fontSize: 13, fontFamily: 'inherit', color: 'var(--lux-text, #1a1a1a)', background: 'var(--lux-bg-elevated, #fff)', border: '1px solid var(--lux-border, #e0ddd6)', borderRadius: 6, outline: 'none', boxSizing: 'border-box' },
  textarea: { resize: 'vertical', minHeight: 56, lineHeight: 1.5 },
  modeBtn: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 3, padding: '10px 12px', background: 'var(--lux-bg-elevated, #fff)', border: '1px solid var(--lux-border, #e0ddd6)', borderRadius: 8, cursor: 'pointer', textAlign: 'left' },
  modeBtnActive: { borderColor: 'var(--lux-text, #1a1a1a)', boxShadow: '0 0 0 1px var(--lux-text, #1a1a1a)' },
  toggle: { position: 'relative', width: 44, height: 24, borderRadius: 12, cursor: 'pointer', flexShrink: 0, transition: 'background 0.2s' },
  toggleKnob: { position: 'absolute', top: 2, left: 2, width: 20, height: 20, background: '#fff', borderRadius: '50%', transition: 'transform 0.2s' },
  actions: { padding: '12px 20px', borderTop: '1px solid var(--lux-border, #e0ddd6)', flexShrink: 0 },
  btn: { padding: '8px 16px', fontSize: 11, fontWeight: 600, letterSpacing: '0.04em', textTransform: 'uppercase', borderRadius: 6, border: '1px solid transparent', cursor: 'pointer' },
  btnPrimary: { background: 'var(--lux-text, #1a1a1a)', color: 'var(--lux-bg, #F9F8F5)' },
  btnSecondary: { background: 'transparent', color: 'var(--lux-text-muted, #888)', borderColor: 'var(--lux-border, #e0ddd6)' },
};

export default CharacterProfileEditor;
