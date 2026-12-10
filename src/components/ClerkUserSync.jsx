import { useEffect } from 'react';
import { useAppAuth } from '../context/AuthWrapper';
import { isSupabaseConfigured, supabase } from '../services/supabaseService';

export default function ClerkUserSync() {
  const { isSignedIn, user } = useAppAuth();

  useEffect(() => {
    if (!isSignedIn || !user) return;
    const firstName = user.firstName || '';
    const lastName = user.lastName || '';
    const email = user.primaryEmailAddress?.emailAddress || user.email || '';
    if (!email) return;

    const payload = {
      firstName,
      lastName,
      fullName: `${firstName} ${lastName}`.trim(),
      email,
      isGuest: false,
    };

    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem('@active_auth_session', JSON.stringify(payload));
        window.localStorage.setItem('@spiritual_register_user', JSON.stringify(payload));
      }
    } catch {
      // ignore storage errors
    }

    if (isSupabaseConfigured && supabase) {
      (async () => {
        try {
          await supabase.from('users').upsert(
            [
              {
                email,
                first_name: firstName,
                last_name: lastName,
                password_hash: '',
                updated_at: new Date().toISOString(),
              },
            ],
            { onConflict: 'email' }
          );
        } catch (err) {
          console.warn('ClerkUserSync users upsert notice:', err);
        }

        try {
          await supabase.from('user_profiles').upsert(
            [
              {
                email,
                first_name: firstName,
                last_name: lastName,
                updated_at: new Date().toISOString(),
              },
            ],
            { onConflict: 'email' }
          );
        } catch {
          // ignore
        }
      })();
    }
  }, [isSignedIn, user]);

  return null;
}
