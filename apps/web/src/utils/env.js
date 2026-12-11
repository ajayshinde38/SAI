export const getChatAppUrl = (path = '', user = null) => {
  const normalizedPath = path ? (path.startsWith('/') || path.startsWith('?') ? path : `/${path}`) : '';
  const envChatUrl =
    typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_CHAT_APP_URL
      ? import.meta.env.VITE_CHAT_APP_URL.replace(/\/+$/, '')
      : 'https://chat.sai.nextarcher.com';
  let url = `${envChatUrl}${normalizedPath}`;

  try {
    let email = user?.email || '';
    let firstName = user?.firstName || user?.fullName || '';

    if (!email && typeof window !== 'undefined' && window.localStorage) {
      const raw =
        window.localStorage.getItem('@active_auth_session') ||
        window.localStorage.getItem('@spiritual_register_user');
      if (raw) {
        try {
          const parsed = JSON.parse(raw);
          email = parsed.email || '';
          firstName = parsed.firstName || (parsed.fullName ? parsed.fullName.split(' ')[0] : '');
        } catch {
          // ignore invalid JSON
        }
      }
    }

    if (!email && typeof window !== 'undefined' && window.location) {
      const params = new URLSearchParams(window.location.search);
      email = params.get('email') || '';
      firstName = params.get('firstName') || '';
    }

    if (email) {
      const sep = url.includes('?') ? '&' : '?';
      const encEmail = encodeURIComponent(email);
      const encName = encodeURIComponent(firstName || 'Kaal');
      if (!url.includes('email=')) {
        url += `${sep}email=${encEmail}&firstName=${encName}`;
      }
    }
  } catch {
    // ignore storage/URL errors
  }

  return url;
};

export const getBackendUrl = (path = '') => {
  const normalizedPath = path ? (path.startsWith('/') ? path : `/${path}`) : '';
  const envBackend =
    typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_BACKEND_URL
      ? import.meta.env.VITE_BACKEND_URL
      : 'https://compiledchat-production.up.railway.app/';

  if (envBackend && typeof envBackend === 'string' && envBackend.trim()) {
    return `${envBackend.replace(/\/+$/, '')}${normalizedPath}`;
  }

  if (typeof window !== 'undefined' && window.location) {
    const { hostname, protocol } = window.location;
    const isLocal = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
    if (/^192\.168\.\d+\.\d+$|^10\.\d+\.\d+\.\d+$|^172\.(1[6-9]|2\d|3[01])\.\d+\.\d+$/.test(hostname)) {
      return `${protocol}//${hostname}:4000${normalizedPath}`;
    }
    if (isLocal) {
      return `http://localhost:4000${normalizedPath}`;
    }
    if (protocol === 'https:' || hostname.endsWith('.vercel.app') || hostname.endsWith('.nextarcher.com') || hostname.endsWith('.kaalquant.com')) {
      return `${window.location.origin}${normalizedPath}`;
    }
  }

  return `http://localhost:4000${normalizedPath}`;
};

export const getTwinJwtSecret = () => {
  if (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_TWIN_JWT_SECRET) {
    return import.meta.env.VITE_TWIN_JWT_SECRET;
  }
  return 'twin-local-test-secret-key-32-chars-long';
};
