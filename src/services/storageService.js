import { getBackendUrl } from '../utils/env';
import { isSupabaseConfigured, supabase } from './supabaseService';

export const REGISTER_USER_KEY = '@spiritual_register_user';
export const ACTIVE_SESSION_KEY = '@active_auth_session';
const BACKEND_URL = getBackendUrl();

const DEFAULT_GUEST = {
  firstName: 'Archer',
  lastName: '',
  fullName: 'Archer',
  isGuest: true,
};

export const generateUUID = () =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        return (c === 'x' ? r : (r & 3) | 8).toString(16);
      });

export const isUUID = (val) =>
  typeof val === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);

export const saveUserData = async (userData) => {
  const now = new Date().toISOString();
  const normalized = {
    ...userData,
    fullName: `${userData.firstName || ''} ${userData.lastName || ''}`.trim(),
    registeredAt: now,
    isGuest: false,
  };

  let savedLocal = false;
  let syncedBackend = false;
  let syncError = null;

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(REGISTER_USER_KEY, JSON.stringify(normalized));
      window.localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(normalized));
      window.localStorage.setItem('user_profile', JSON.stringify(normalized));
    }
    savedLocal = true;
  } catch (err) {
    console.error('Error saving local user data:', err);
  }

  try {
    const res = await fetch(`${BACKEND_URL}/api/v1/chat/sync-user`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: normalized.id || generateUUID(),
        email: normalized.email,
        firstName: normalized.firstName,
        lastName: normalized.lastName,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0 && data[0].id) {
        normalized.id = data[0].id;
        if (typeof window !== 'undefined' && window.localStorage) {
          window.localStorage.setItem(REGISTER_USER_KEY, JSON.stringify(normalized));
          window.localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(normalized));
        }
      }
      syncedBackend = true;
    }
  } catch (err) {
    console.warn('Backend sync-user notice during saveUserData:', err);
  }

  if (!syncedBackend && isSupabaseConfigured && supabase && normalized.email) {
    try {
      const row = {
        first_name: userData.firstName || '',
        last_name: userData.lastName || '',
        age: parseInt(userData.age, 10) || null,
        gender: userData.gender || '',
        profession: userData.profession || '',
        phone: userData.phone || '',
        email: userData.email || '',
        phone_verified: Boolean(userData.phoneVerified),
        email_verified: Boolean(userData.emailVerified),
        updated_at: now,
      };
      const { error } = await supabase.from('users').upsert([row], { onConflict: 'email' });
      if (!error) syncedBackend = true;
    } catch (err) {
      syncError = err.message;
    }
  }

  return {
    success: savedLocal || syncedBackend,
    syncedSupabase: syncedBackend,
    error: syncError,
    data: normalized,
  };
};

export const getUserData = async (emailOverride = null) => {
  let email = emailOverride || '';
  let cachedUser = null;

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const activeRaw = window.localStorage.getItem(ACTIVE_SESSION_KEY);
      const regRaw = window.localStorage.getItem(REGISTER_USER_KEY);
      const profileRaw = window.localStorage.getItem('user_profile');

      let parsed = null;
      if (activeRaw) {
        try {
          parsed = JSON.parse(activeRaw);
        } catch {
          // ignore
        }
      }
      if (!parsed && regRaw) {
        try {
          parsed = JSON.parse(regRaw);
        } catch {
          // ignore
        }
      }
      if (!parsed && profileRaw) {
        try {
          parsed = JSON.parse(profileRaw);
        } catch {
          // ignore
        }
      }

      if (parsed) {
        cachedUser = parsed;
        if (!email) email = parsed.email || '';
      }

      if (!email && window.location) {
        email = new URLSearchParams(window.location.search).get('email') || '';
      }
    }
  } catch (err) {
    console.error('Error reading local user data:', err);
  }

  if (email) {
    const cleanEmail = email.toLowerCase().trim();
    try {
      const res = await fetch(`${BACKEND_URL}/api/v1/chat/sync-user`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: cleanEmail,
          firstName: cachedUser?.firstName || 'Archer',
          lastName: cachedUser?.lastName || '',
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          const row = data[0];
          const synced = {
            id: row.id || cachedUser?.id || generateUUID(),
            firstName: row.first_name || cachedUser?.firstName || 'Archer',
            lastName: row.last_name || cachedUser?.lastName || '',
            fullName: `${row.first_name || cachedUser?.firstName || 'Archer'} ${
              row.last_name || cachedUser?.lastName || ''
            }`.trim(),
            email: row.email || cleanEmail,
            isGuest: false,
          };
          try {
            if (typeof window !== 'undefined' && window.localStorage) {
              window.localStorage.setItem(REGISTER_USER_KEY, JSON.stringify(synced));
              window.localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(synced));
            }
          } catch {
            // ignore
          }
          return synced;
        }
      }
    } catch (err) {
      console.warn('Backend sync-user check notice:', err);
    }

    if (cachedUser && cachedUser.email) {
      return { ...cachedUser, isGuest: false };
    }
    return {
      id: cachedUser?.id || generateUUID(),
      firstName: cachedUser?.firstName || 'Archer',
      lastName: cachedUser?.lastName || '',
      fullName: cachedUser?.fullName || 'Archer',
      email: cleanEmail,
      isGuest: false,
    };
  }

  if (cachedUser && cachedUser.email) {
    return { ...cachedUser, isGuest: false };
  }
  if (
    cachedUser &&
    cachedUser.firstName &&
    cachedUser.firstName !== 'Archer' &&
    cachedUser.isGuest !== true
  ) {
    return { ...cachedUser, isGuest: false };
  }
  return DEFAULT_GUEST;
};

export const getOrCreateUserId = async (user) => {
  if (user && user.id && isUUID(user.id)) return user.id;
  const email = user?.email ? user.email.toLowerCase().trim() : '';
  if (!email) return null;

  try {
    const res = await fetch(`${BACKEND_URL}/api/v1/chat/sync-user`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: generateUUID(),
        email,
        firstName: user?.firstName || 'Archer',
        lastName: user?.lastName || '',
      }),
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0 && data[0].id) {
        return data[0].id;
      }
    }
  } catch (err) {
    console.error('getOrCreateUserId error:', err);
  }

  return generateUUID();
};

export const saveChatSession = async (session, chatType = 'spiritual') => {
  if (!session) return;
  const sessionId = isUUID(session.id) ? session.id : generateUUID();

  try {
    const user = await getUserData();
    const userId = await getOrCreateUserId(user);
    const email = user?.email || '';
    const title =
      session.title ||
      session.messages?.find((m) => m.sender === 'user' || m.role === 'user')?.text ||
      (chatType === 'twin' ? 'Digital Twin Chat' : 'Spiritual Chat');

    const sessionPayload = {
      id: sessionId,
      user_id: userId || generateUUID(),
      title: (title || 'New Chat').substring(0, 100),
      status: 'active',
      session_type: chatType,
      updated_at: new Date().toISOString(),
    };

    const msgPayload =
      Array.isArray(session.messages) && session.messages.length > 0
        ? session.messages.map((m) => ({
            id: isUUID(m.id) ? m.id : generateUUID(),
            session_id: sessionId,
            user_id: userId || sessionPayload.user_id,
            role:
              m.sender === 'user' || m.sender === 'human' || m.role === 'user'
                ? 'user'
                : 'assistant',
            content: typeof m.text === 'string' ? m.text : m.content || JSON.stringify(m),
            created_at: new Date().toISOString(),
          }))
        : [];

    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(
          `@chat_session_msgs_${sessionId}`,
          JSON.stringify(session.messages || [])
        );
        const listKey = `@chat_sessions_${chatType}_${email ? email.toLowerCase().trim() : 'guest'}`;
        const existingRaw = window.localStorage.getItem(listKey);
        const sessions = existingRaw ? JSON.parse(existingRaw) : [];
        const existingIdx = sessions.findIndex((item) => item.id === sessionId);
        const summary = {
          id: sessionId,
          chatType,
          title: sessionPayload.title,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          createdAt: sessionPayload.updated_at,
          messages: session.messages,
        };
        if (existingIdx >= 0) {
          sessions[existingIdx] = summary;
        } else {
          sessions.unshift(summary);
        }
        window.localStorage.setItem(listKey, JSON.stringify(sessions.slice(0, 50)));
      }
    } catch (err) {
      console.warn('Local chat cache notice:', err);
    }

    try {
      await fetch(`${BACKEND_URL}/api/v1/chat/sync-session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionPayload,
          msgPayload,
          email,
        }),
      });
    } catch (err) {
      console.warn('Backend sync-session notice:', err);
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('chat-sessions-changed', {
          detail: { chatType, sessionId },
        })
      );
    }
  } catch (err) {
    console.error('Error saving chat session:', err);
  }
};

export const getLocalChatSessions = (chatType = 'twin') => {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith(`@chat_sessions_${chatType}`)) {
        const raw = window.localStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      }
    }
  } catch {
    // ignore
  }
  return [];
};

export const getChatSessions = async (emailOverride = null, chatType = null) => {
  let localSessions = [];
  try {
    const user = await getUserData(emailOverride);
    const email = user?.email
      ? user.email.toLowerCase().trim()
      : emailOverride
        ? emailOverride.toLowerCase().trim()
        : 'guest';
    const userId = user?.id;
    const listKey = `@chat_sessions_${chatType || 'all'}_${email}`;

    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(listKey);
      if (raw) {
        try {
          localSessions = JSON.parse(raw);
        } catch {
          // ignore
        }
      }
    }

    const url = `${BACKEND_URL}/api/v1/chat/sessions?user_id=${encodeURIComponent(
      userId || ''
    )}&email=${encodeURIComponent(email || '')}&session_type=${encodeURIComponent(chatType || '')}`;

    const res = await fetch(url);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        const merged = data.map((row) => {
          const localMatch = localSessions.find((s) => s.id === row.id);
          return {
            id: row.id,
            chatType: row.session_type || row.status || 'spiritual',
            title: row.title || 'Chat Session',
            time: new Date(row.created_at || row.updated_at).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            }),
            createdAt: row.created_at || row.updated_at,
            messages: localMatch?.messages || null,
          };
        });
        try {
          if (typeof window !== 'undefined' && window.localStorage) {
            window.localStorage.setItem(listKey, JSON.stringify(merged.slice(0, 50)));
          }
        } catch {
          // ignore
        }
        return merged;
      }
    }
  } catch (err) {
    console.warn('getChatSessions notice:', err);
  }
  return localSessions;
};

export const getChatMessagesForSession = async (sessionId) => {
  if (!sessionId) return [];

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(`@chat_session_msgs_${sessionId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    }
  } catch {
    // ignore
  }

  try {
    const res = await fetch(
      `${BACKEND_URL}/api/v1/chat/sessions/${encodeURIComponent(sessionId)}/messages-proxy`
    );
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        const mapped = data.map((m) => ({
          id: m.id,
          sender: m.role === 'assistant' || m.role === 'twin' ? 'twin' : 'user',
          text: m.content,
        }));
        try {
          if (typeof window !== 'undefined' && window.localStorage) {
            window.localStorage.setItem(`@chat_session_msgs_${sessionId}`, JSON.stringify(mapped));
          }
        } catch {
          // ignore
        }
        return mapped;
      }
    }
  } catch (err) {
    console.warn('getChatMessagesForSession notice:', err);
  }

  return [];
};
