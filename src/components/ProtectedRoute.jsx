import React from 'react';
import { Navigate } from 'react-router-dom';

export function hasAuthenticatedSession() {
  try {
    if (typeof window !== 'undefined') {
      if (window.location && window.location.search) {
        const params = new URLSearchParams(window.location.search);
        const emailParam = params.get('email');
        const nameParam = params.get('firstName') || params.get('name') || '';
        if (emailParam && emailParam.includes('@')) {
          const cleanEmail = emailParam.trim();
          const cleanName = nameParam.trim() || 'Archer';
          const sessionObj = {
            email: cleanEmail,
            firstName: cleanName,
            fullName: cleanName,
            isGuest: false,
          };
          try {
            window.localStorage.setItem('@active_auth_session', JSON.stringify(sessionObj));
            window.localStorage.setItem('@spiritual_register_user', JSON.stringify(sessionObj));
            window.localStorage.setItem('user_profile', JSON.stringify(sessionObj));
          } catch {
            // ignore
          }
          return true;
        }
      }

      if (window.localStorage) {
        const keys = ['@active_auth_session', '@spiritual_register_user', 'user_profile'];
        for (const key of keys) {
          const raw = window.localStorage.getItem(key);
          if (raw) {
            try {
              const parsed = JSON.parse(raw);
              if (
                parsed &&
                (parsed.email || parsed.scanned || parsed.firstName || parsed.isGuest === false)
              ) {
                return true;
              }
            } catch {
              // ignore
            }
          }
        }
        if (
          window.localStorage.getItem('@telemetry_analysis_result') ||
          window.localStorage.getItem('@aura_scan_completed')
        ) {
          return true;
        }
      }
    }
  } catch {
    // ignore
  }
  return false;
}

export default function ProtectedRoute({ children }) {
  return hasAuthenticatedSession() ? children : <Navigate to="/scan" replace />;
}
