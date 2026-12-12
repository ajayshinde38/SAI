import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import AuroraBackground from '../components/AuroraBackground';
import { InputField } from '../components/FormControls';
import ToastBanner from '../components/ToastBanner';
import ProfilePhoto from '../components/ProfilePhoto';
import { useAppAuth } from '../context/AuthWrapper';
import { apiClient } from '../lib/api';
import { DEFAULT_TIMEZONE, normalizeProfileTimezone, profileTimezones } from '../utils/profilePreferences';
import { getProfileFullName } from '../utils/userDisplay';
import { Download, LogOut, Trash2, RefreshCw, ShieldCheck } from 'lucide-react';

const CONSENT_VERSION = '2026-12-profile-v2';
const LANGUAGE_OPTIONS = [
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी' },
  { id: 'mr', label: 'मराठी' },
  { id: 'hinglish', label: 'Hinglish' },
];

const TOGGLEABLE_CONSENTS = [
  {
    kind: 'chat_analysis',
    label: 'Update my Life Dashboard',
    desc: 'Use my chats to create reflection scores and insights. I can switch this off at any time.',
  },
  {
    kind: 'twin',
    label: 'Personalise my Digital Twin',
    desc: 'Use my saved profile, memories, and insights for Twin conversations and tasks.',
  },
];

export default function SettingsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { profile, consents, refreshProfile, signOut, user, isSignedIn } = useAppAuth();

  const resolvedFullName = getProfileFullName(profile, user);
  const [displayName, setDisplayName] = useState(resolvedFullName);
  const [nameEdited, setNameEdited] = useState(false);
  const [timezone, setTimezone] = useState(normalizeProfileTimezone(profile?.timezone));
  const timezones = useMemo(profileTimezones, []);
  const [language, setLanguage] = useState(profile?.language || 'en');
  const [deleteText, setDeleteText] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editingContent, setEditingContent] = useState('');
  const [toastMsg, setToastMsg] = useState(null);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3200);
  };

  useEffect(() => {
    if (profile) {
      setTimezone(normalizeProfileTimezone(profile.timezone));
      setLanguage(profile.language || 'en');
    }
  }, [profile]);

  useEffect(() => {
    if (!nameEdited) setDisplayName(resolvedFullName);
  }, [resolvedFullName, nameEdited]);

  const memoryQuery = useQuery({
    queryKey: ['memory', user?.id],
    queryFn: () => apiClient.listMemory(),
    enabled: Boolean(isSignedIn && user?.id),
    refetchInterval: editingId ? false : 15_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
  });

  const saveProfileMutation = useMutation({
    mutationFn: () =>
      apiClient.patchMe({
        displayName: getProfileFullName({ displayName }, null),
        timezone: timezone.trim(),
        language,
      }),
    onSuccess: async () => {
      await refreshProfile();
      setNameEdited(false);
      showToast('Profile settings saved.');
    },
    onError: (err) => showToast(err?.message || 'Failed to save profile.'),
  });

  const toggleConsentMutation = useMutation({
    mutationFn: ({ kind, granted }) =>
      apiClient.recordConsent({ kind, version: CONSENT_VERSION, granted }),
    onSuccess: async () => {
      await refreshProfile();
      showToast('Consent preference updated.');
    },
    onError: (err) => showToast(err?.message || 'Failed to update consent.'),
  });

  const updateMemoryMutation = useMutation({
    mutationFn: ({ id, content }) => apiClient.updateMemory(id, { content }),
    onSuccess: () => {
      setEditingId(null);
      queryClient.invalidateQueries({ queryKey: ['memory'] });
      showToast('Memory updated.');
    },
    onError: (err) => showToast(err?.message || 'Could not update this memory.'),
  });

  const deleteMemoryMutation = useMutation({
    mutationFn: (id) => apiClient.deleteMemory(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['memory'] });
      showToast('Memory item removed.');
    },
    onError: (err) => showToast(err?.message || 'Could not delete this memory.'),
  });

  const forgetAllMutation = useMutation({
    mutationFn: () => apiClient.forgetAllMemory(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['memory'] });
      showToast('All memories, insights, and summaries cleared.');
    },
    onError: (err) => showToast(err?.message || 'Could not clear saved memories.'),
  });

  const deleteAccountMutation = useMutation({
    mutationFn: () => apiClient.deleteAccount(),
    onSuccess: async () => {
      await signOut('local');
      navigate('/register', { replace: true });
    },
    onError: (err) => showToast(err?.message || 'Account deletion failed.'),
  });

  const exportDataMutation = useMutation({
    mutationFn: async () => {
      const payload = await apiClient.exportMyData();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `kaal-quant-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    },
    onSuccess: () => showToast('Your JSON export download has started.'),
    onError: (err) => showToast(err?.message || 'Failed to export account data.'),
  });

  const memories = memoryQuery.data?.items || [];

  return (
    <AuroraBackground>
      <ToastBanner message={toastMsg} />
      <div className="register-container" style={{ maxWidth: 640 }}>
        <div className="register-header">
          <h1 className="register-header-title">USER PROFILE</h1>
          <span className="register-header-divider">— ✦ —</span>
          <p className="register-header-subtitle">Profile, Consents &amp; Memory Control</p>
        </div>

        {/* Profile */}
        <div className="register-form-card" style={{ marginBottom: 20 }}>
          <h2 className="register-step-title" style={{ fontSize: 18, marginBottom: 12 }}>
            Personalisation
          </h2>
          <div className="flex items-center gap-4 mb-5">
            <ProfilePhoto size={72} />
            <div>
              <p className="text-sm text-white font-semibold">Profile photo</p>
              <p className="text-xs text-white/55 mt-1">Click your photo to change it everywhere: seeker card, Digital Twin, and Settings.</p>
              <p className="text-xs text-emerald-200/70 mt-2">Your Digital Twin uses an agent-inspired visual theme to enhance your experience, while your profile keeps the original photo.</p>
            </div>
          </div>
          <InputField
            label="✧ DISPLAY NAME"
            value={displayName}
            onChangeText={(value) => { setNameEdited(true); setDisplayName(value); }}
            placeholder="Your full name"
          />
          <p className="text-xs text-white/55 -mt-2 mb-5">Enter your full name. We add “Seeker” before it in the app to personalise your experience; it is a display title, not part of your saved name.</p>
          <div className="mb-5">
            <label htmlFor="profile-timezone" className="gender-picker-label">TIME ZONE</label>
            <select id="profile-timezone" value={timezone} onChange={(event) => setTimezone(event.target.value)}
              className="w-full rounded-xl border border-white/10 bg-[#1b192a] px-4 py-3 text-sm text-white focus:outline-none focus:border-purple-300/60">
              {!timezones.includes(timezone) && <option value={timezone}>{timezone.replaceAll('_', ' ')}</option>}
              {timezones.map((zone) => <option key={zone} value={zone}>{zone === DEFAULT_TIMEZONE ? 'India · IST (UTC+05:30) — default' : zone.replaceAll('_', ' ')}</option>)}
            </select>
            <p className="text-xs text-white/50 mt-2">India is the default. Choose another time zone for your dashboard dates and times.</p>
          </div>
          <div className="gender-picker-container">
            <label className="gender-picker-label">DEFAULT REPLY LANGUAGE</label>
            <div className="gender-options-row" role="radiogroup" aria-label="Default reply language">
              {LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={language === opt.id}
                  className={`gender-option-btn ${language === opt.id ? 'selected' : ''}`}
                  onClick={() => setLanguage(opt.id)}
                >
                  <span>{opt.label}{language === opt.id ? ' ✓' : ''}</span>
                </button>
              ))}
            </div>
            <p className="text-xs text-white/60 mt-2">Default replies: <strong className="text-purple-200">{LANGUAGE_OPTIONS.find((option) => option.id === language)?.label}</strong>. English is suggested. You can request another language in a conversation; save to apply this preference.</p>
          </div>
          <button
            className="register-primary-btn"
            onClick={() => saveProfileMutation.mutate()}
            disabled={saveProfileMutation.isPending}
          >
            {saveProfileMutation.isPending ? 'Saving…' : 'Save personalisation'}
          </button>
        </div>

        {/* Consents */}
        <div className="register-form-card" style={{ marginBottom: 20 }}>
          <h2 className="register-step-title" style={{ fontSize: 18, marginBottom: 12 }}>
            <span className="inline-flex items-center gap-2"><ShieldCheck size={18} />Privacy Consents</span>
          </h2>
          <p className="text-xs text-white/60 mb-4">Optional choices, off until you enable them. Switching off stops new use of that feature; it does not delete earlier records.</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {TOGGLEABLE_CONSENTS.map((item) => {
              const granted = consents?.[item.kind]?.granted === true;
              return (
                <label
                  key={item.kind}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: '10px 12px',
                    borderRadius: 12,
                    background: 'rgba(255,255,255,0.04)',
                    border: '1px solid rgba(255,255,255,0.08)',
                    cursor: 'pointer',
                  }}
                >
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#fff' }}>{item.label}</div>
                    <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 2 }}>{item.desc}</div>
                  </div>
                  <input
                    type="checkbox"
                    role="switch"
                    aria-label={item.label}
                    aria-checked={granted}
                    checked={granted}
                    disabled={toggleConsentMutation.isPending}
                    onChange={(e) =>
                      toggleConsentMutation.mutate({ kind: item.kind, granted: e.target.checked })
                    }
                  />
                </label>
              );
            })}
          </div>
          <p className="text-xs text-white/50 mt-4">Ordinary chats still store messages and may save useful memories for future replies. Review or remove those below. Read the <Link to="/privacy" className="text-cyan-200 underline">privacy notice</Link> for the data used and your choices.</p>
        </div>

        {/* What SAI remembers */}
        <div className="register-form-card" style={{ marginBottom: 20 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 12,
            }}
          >
            <h2 className="register-step-title" style={{ fontSize: 18, margin: 0 }}>
              What SAI Remembers
            </h2>
            {memories.length > 0 && (
              <button
                type="button"
                className="register-secondary-btn"
                style={{ width: 'auto', marginTop: 0, padding: '6px 12px', fontSize: 11 }}
                onClick={() => forgetAllMutation.mutate()}
                disabled={forgetAllMutation.isPending}
              >
                Forget Everything
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 mb-3 text-[11px] text-white/50">
            <span>{memoryQuery.isFetching ? 'Updating saved memories…' : 'Refreshes every 15 seconds while this page is open'}</span>
            <button type="button" onClick={() => void memoryQuery.refetch()} disabled={memoryQuery.isFetching}
              className="inline-flex items-center gap-1 text-cyan-200 cursor-pointer disabled:opacity-40"><RefreshCw size={12} />Refresh</button>
          </div>

          {memoryQuery.isLoading ? (
            <p style={{ fontSize: 13, color: '#9ca3af' }}>Loading memories...</p>
          ) : memoryQuery.isError ? (
            <p style={{ fontSize: 13, color: '#ff4d4d' }}>
              Could not load saved memories. Use Refresh to try again.
            </p>
          ) : memories.length === 0 ? (
            <p style={{ fontSize: 13, color: '#9ca3af' }}>
              SAI hasn&apos;t stored any personal memory facts yet.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {memories.map((m) => (
                <div
                  key={m.id}
                  style={{
                    padding: 12,
                    borderRadius: 12,
                    background: 'rgba(255,255,255,0.04)',
                    border: '1px solid rgba(255,255,255,0.08)',
                  }}
                >
                  <div style={{ fontSize: 10, color: '#00e5ff', textTransform: 'uppercase' }}>
                    {m.kind}
                  </div>
                  {editingId === m.id ? (
                    <div style={{ marginTop: 6 }}>
                      <input
                        className="input-field-control"
                        value={editingContent}
                        onChange={(e) => setEditingContent(e.target.value)}
                      />
                      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                        <button
                          type="button"
                          className="register-primary-btn"
                          style={{ padding: '6px 12px', fontSize: 12 }}
                          onClick={() =>
                            updateMemoryMutation.mutate({ id: m.id, content: editingContent })
                          }
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          className="register-secondary-btn"
                          style={{ marginTop: 0, padding: '6px 12px', fontSize: 12 }}
                          onClick={() => setEditingId(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 10,
                        marginTop: 4,
                      }}
                    >
                      <span style={{ fontSize: 13, color: '#f3f4f6' }}>{m.content}</span>
                      <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                        <button
                          type="button"
                          style={{ background: 'none', border: 'none', color: '#00e5ff', fontSize: 12, cursor: 'pointer' }}
                          onClick={() => {
                            setEditingId(m.id);
                            setEditingContent(m.content);
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          style={{ background: 'none', border: 'none', color: '#f87171', fontSize: 12, cursor: 'pointer' }}
                          onClick={() => deleteMemoryMutation.mutate(m.id)}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Account & Data */}
        <div className="register-form-card">
          <h2 className="register-step-title" style={{ fontSize: 18, marginBottom: 12 }}>
            Data &amp; Account Controls
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <button
              type="button"
              className="register-secondary-btn"
              style={{ marginTop: 0 }}
              disabled={exportDataMutation.isPending}
              onClick={() => exportDataMutation.mutate()}
            >
              <span className="inline-flex items-center gap-2"><Download size={16} />{exportDataMutation.isPending ? 'Preparing download…' : 'Download my data · JSON'}</span>
            </button>
            <p className="text-xs text-white/50">A structured copy of your account data, chats, saved memories, and app records. Store the file privately.</p>
            <button
              type="button"
              className="register-secondary-btn"
              style={{ marginTop: 0 }}
              onClick={() => void signOut()}
            >
              <span className="inline-flex items-center gap-2"><LogOut size={16} />Sign out</span>
            </button>
            <p className="text-xs text-white/50">End your current browser session. Your saved account data stays available when you sign in again.</p>
          </div>

          <div
            style={{
              marginTop: 18,
              paddingTop: 16,
              borderTop: '1px solid rgba(255,255,255,0.1)',
            }}
          >
            <InputField
              label="TYPE DELETE TO REQUEST PERMANENT ACCOUNT DELETION"
              value={deleteText}
              onChangeText={setDeleteText}
              placeholder="DELETE"
            />
            <button
              type="button"
              className="register-secondary-btn"
              style={{
                borderColor: 'rgba(239, 68, 68, 0.5)',
                color: '#f87171',
              }}
              disabled={deleteText !== 'DELETE' || deleteAccountMutation.isPending}
              onClick={() => deleteAccountMutation.mutate()}
            >
              <span className="inline-flex items-center gap-2"><Trash2 size={16} />{deleteAccountMutation.isPending ? 'Submitting request…' : 'Request account deletion'}</span>
            </button>
            <p className="text-xs text-white/50 mt-2">This removes your account and associated app records after the request is processed. It is not instant and cannot be undone once completed. Download a copy first if needed.</p>
          </div>

          <div
            style={{
              marginTop: 18,
              paddingTop: 14,
              borderTop: '1px solid rgba(255,255,255,0.08)',
              display: 'flex',
              justifyContent: 'center',
              flexWrap: 'wrap',
              gap: 14,
              fontSize: 12,
            }}
          >
            <Link to="/methodology" style={{ color: '#00e5ff' }}>
              Methodology
            </Link>
            <Link to="/terms" style={{ color: '#00e5ff' }}>
              Terms
            </Link>
            <Link to="/privacy" style={{ color: '#00e5ff' }}>
              Privacy notice
            </Link>
            <Link to="/crisis" style={{ color: '#f87171' }}>
              Crisis Resources
            </Link>
          </div>
        </div>
      </div>
    </AuroraBackground>
  );
}
