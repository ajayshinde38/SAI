import React, { useEffect } from 'react';
import { getChatAppUrl } from '../utils/env';

export default function ChatRedirectPage() {
  useEffect(() => {
    let email = '';
    let firstName = '';
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const raw =
          window.localStorage.getItem('@active_auth_session') ||
          window.localStorage.getItem('@spiritual_register_user');
        if (raw) {
          const parsed = JSON.parse(raw);
          email = parsed.email || '';
          firstName =
            parsed.firstName ||
            parsed.first_name ||
            (parsed.full_name ? parsed.full_name.split(' ')[0] : '');
        }
      }
    } catch {
      // ignore
    }

    const params = new URLSearchParams();
    if (email) params.set('email', email);
    if (firstName) params.set('firstName', firstName);
    const qs = params.toString();
    window.location.href = getChatAppUrl(qs ? `?${qs}` : '');
  }, []);

  return (
    <div
      style={{
        background: '#050510',
        color: '#00e5ff',
        height: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: 'sans-serif',
      }}
    >
      Redirecting to AI Chat Screen...
    </div>
  );
}
