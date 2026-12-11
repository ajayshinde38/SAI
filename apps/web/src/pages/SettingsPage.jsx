import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import AuroraBackground from '../components/AuroraBackground';
import { InputField } from '../components/FormControls';
import ToastBanner from '../components/ToastBanner';
import { useAppAuth } from '../context/AuthWrapper';
import { apiClient } from '../lib/api';

const CONSENT_VERSION = '2026-12';
const LANGUAGE_OPTIONS = [
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी' },
  { id: 'mr', label: 'मराठी' },
  { id: 'hinglish', label: 'Hinglish' },
];

const TOGGLEABLE_CONSENTS = [
  {
    kind: 'chat_analysis',
    label: 'Conversation Telemetry Analysis',
    desc: 'Allow SAI to analyze completed sessions to build your Life Dashboard.',
  },
  {
    kind: 'face_scan',
    label: 'On-Device Aura Camera Scan',
    desc: 'Allow local facial expression analysis (no images or frames stored).',
  },
  {
    kind: 'face_descriptor',
    label: '1:1 Welcome-Back Descriptor',
    desc: 'Store a numeric vector for optional recognition while signed in.',
  },
  {
    kind: 'twin',
    label: 'Digital Twin Workspace',
    desc: 'Enable Soul Card computation and Digital Twin reflective chat.',
  },
];

export default function SettingsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { profile, consents, refreshProfile, signOut } = useAppAuth();

  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [timezone, setTimezone] = useState(profile?.timezone || 'Asia/Kolkata');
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
      setDisplayName(profile.displayName || '');
      setTimezone(profile.timezone || 'Asia/Kolkata');
      setLanguage(profile.language || 'en');
    }
  }, [profile]);

  const memoryQuery = useQuery({
    queryKey: ['memory'],
    queryFn: () => apiClient.listMemory(),
  });

  const saveProfileMutation = useMutation({
    mutationFn: () =>
      apiClient.patchMe({
        displayName: displayName.trim(),
        timezone: timezone.trim(),
        language,
      }),
    onSuccess: async () => {
      await refreshProfile();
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
  });

  const deleteMemoryMutation = useMutation({
    mutationFn: (id) => apiClient.deleteMemory(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['memory'] });
      showToast('Memory item removed.');
    },
  });

  const forgetAllMutation = useMutation({
    mutationFn: () => apiClient.forgetAllMemory(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['memory'] });
      showToast('All memories, insights, and summaries cleared.');
    },
  });

  const deleteAccountMutation = useMutation({
    mutationFn: () => apiClient.deleteAccount(),
    onSuccess: async () => {
      await signOut('local');
      navigate('/scan', { replace: true });
    },
    onError: (err) => showToast(err?.message || 'Account deletion failed.'),
  });

  const deleteFaceDataMutation = useMutation({
    mutationFn: () => apiClient.deleteFaceData(),
    onSuccess: () => showToast('All saved aura scans and face descriptors have been deleted.'),
    onError: (err) => showToast(err?.message || 'Unable to delete face data.'),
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
          <h1 className="register-header-title">SETTINGS &amp; PRIVACY</h1>
          <span className="register-header-divider">— ✦ —</span>
          <p className="register-header-subtitle">Profile, Consents &amp; Memory Control</p>
        </div>

        {/* Profile */}
        <div className="register-form-card" style={{ marginBottom: 20 }}>
          <h2 className="register-step-title" style={{ fontSize: 18, marginBottom: 12 }}>
            Profile Preferences
          </h2>
          <InputField
            label="✧ DISPLAY NAME"
            value={displayName}
            onChangeText={setDisplayName}
            placeholder="Your name"
          />
          <InputField
            label="🌐 TIMEZONE"
            value={timezone}
            onChangeText={setTimezone}
            placeholder="Asia/Kolkata"
          />
          <div className="gender-picker-container">
            <label className="gender-picker-label">✦ LANGUAGE</label>
            <div className="gender-options-row">
              {LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`gender-option-btn ${language === opt.id ? 'selected' : ''}`}
                  onClick={() => setLanguage(opt.id)}
                >
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>
          <button
            className="register-primary-btn"
            onClick={() => saveProfileMutation.mutate()}
            disabled={saveProfileMutation.isPending}
          >
            {saveProfileMutation.isPending ? 'Saving...' : 'Save Profile'}
          </button>
        </div>

        {/* Consents */}
        <div className="register-form-card" style={{ marginBottom: 20 }}>
          <h2 className="register-step-title" style={{ fontSize: 18, marginBottom: 12 }}>
            Privacy Consents
          </h2>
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

          {memoryQuery.isLoading ? (
            <p style={{ fontSize: 13, color: '#9ca3af' }}>Loading memories...</p>
          ) : memoryQuery.isError ? (
            <p style={{ fontSize: 13, color: '#ff4d4d' }}>
              Could not load memory items. Please try again.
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
              {exportDataMutation.isPending ? 'Preparing Export...' : 'Export My Data (JSON)'}
            </button>
            <button
              type="button"
              className="register-secondary-btn"
              style={{ marginTop: 0 }}
              disabled={deleteFaceDataMutation.isPending}
              onClick={() => deleteFaceDataMutation.mutate()}
            >
              {deleteFaceDataMutation.isPending ? 'Deleting Face Data...' : 'Delete My Face Data'}
            </button>
            <button
              type="button"
              className="register-secondary-btn"
              style={{ marginTop: 0 }}
              onClick={() => void signOut('global')}
            >
              Sign Out Everywhere
            </button>
          </div>

          <div
            style={{
              marginTop: 18,
              paddingTop: 16,
              borderTop: '1px solid rgba(255,255,255,0.1)',
            }}
          >
            <InputField
              label="⚠ TYPE DELETE TO PERMANENTLY DELETE ACCOUNT"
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
              {deleteAccountMutation.isPending ? 'Deleting Account...' : 'Delete My Account'}
            </button>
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
              Terms (Draft)
            </Link>
            <Link to="/privacy" style={{ color: '#00e5ff' }}>
              Privacy (Draft)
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
