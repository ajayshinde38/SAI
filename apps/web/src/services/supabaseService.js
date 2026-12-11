import { createClient } from '@supabase/supabase-js';

const STORAGE_KEY_PROFILES = 'spiritualize_authorized_profiles';

const browserStorage = {
  getItem: (key) =>
    typeof window !== 'undefined' && window.localStorage ? window.localStorage.getItem(key) : null,
  setItem: (key, value) => {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, value);
    }
  },
  removeItem: (key) => {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(key);
    }
  },
};

const asyncStorageShim = {
  getItem: async (key) => browserStorage.getItem(key),
  setItem: async (key, value) => browserStorage.setItem(key, value),
  removeItem: async (key) => browserStorage.removeItem(key),
};

const env = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {};
const supabaseUrl = (env.VITE_SUPABASE_URL || '').trim();
const supabaseKey = (
  env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  env.VITE_SUPABASE_ANON_KEY ||
  ''
).trim();

export const isSupabaseConfigured = Boolean(
  supabaseUrl && supabaseKey && !supabaseUrl.includes('your-supabase-project')
);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseKey, {
      auth: {
        storage: browserStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    })
  : null;

export const supabaseService = {
  async checkConnection() {
    if (!isSupabaseConfigured || !supabase) {
      return {
        connected: false,
        mode: 'local',
        message: 'Supabase URL/Key missing. Using local storage mode.',
      };
    }
    try {
      const { error } = await supabase.from('profiles').select('id').limit(1);
      if (error && error.code !== 'PGRST116') {
        return {
          connected: false,
          mode: 'configured_offline',
          message: error.message,
        };
      }
      return {
        connected: true,
        mode: 'supabase',
        message: 'Connected to Supabase PostgreSQL',
      };
    } catch (err) {
      return {
        connected: false,
        mode: 'local',
        message: err.message,
      };
    }
  },

  async fetchMicroTasks() {
    const defaults = [
      {
        id: '1',
        title: 'Under 10-Min Micro Tasks',
        desc: 'Complete quick AI tasks to build steady passive earnings.',
        completed: false,
      },
      {
        id: '2',
        title: 'Automated Yield',
        desc: 'Earn rewards automatically as AI models run in background.',
        completed: false,
      },
      {
        id: '3',
        title: 'Daily Mindfulness Check',
        desc: 'Complete a brief daily reflection to stay aligned.',
        completed: true,
      },
    ];

    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase
          .from('micro_tasks')
          .select('*')
          .order('created_at', { ascending: true });
        if (!error && data && data.length > 0) {
          return { source: 'supabase', tasks: data };
        }
      } catch (err) {
        console.warn('Error fetching tasks from Supabase:', err);
      }
    }

    return { source: 'default', tasks: defaults };
  },

  async saveAuthorizedUserProfile({ platform, userProfile }) {
    const record = {
      id: `auth_${platform}_${Date.now()}`,
      platform,
      name: userProfile.name,
      handle: userProfile.handle,
      age: userProfile.age,
      address: userProfile.address,
      email: userProfile.email,
      token: userProfile.token,
      verified_date: userProfile.verifiedDate || new Date().toISOString(),
      created_at: new Date().toISOString(),
    };

    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const raw = window.localStorage.getItem(STORAGE_KEY_PROFILES);
        const map = raw ? JSON.parse(raw) : {};
        map[platform] = record;
        window.localStorage.setItem(STORAGE_KEY_PROFILES, JSON.stringify(map));
      }
      await asyncStorageShim.setItem(STORAGE_KEY_PROFILES, JSON.stringify(record));
    } catch (err) {
      console.warn('[DB] Local cache auth profile error:', err);
    }

    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase
          .from('user_profiles')
          .upsert([
            {
              platform,
              full_name: userProfile.name,
              username: userProfile.handle,
              age: userProfile.age,
              address: userProfile.address,
              email: userProfile.email,
              access_token: userProfile.token,
              updated_at: new Date().toISOString(),
            },
          ])
          .select();

        if (!error && data && data.length > 0) {
          return {
            success: true,
            source: 'supabase',
            data: data[0],
            recordPayload: record,
          };
        }
      } catch (err) {
        console.warn('[DB Supabase] Save user_profiles error:', err);
      }
    }

    return { success: true, source: 'local', data: record };
  },

  async fetchAuthorizedUserProfiles() {
    if (isSupabaseConfigured && supabase) {
      try {
        let { data, error } = await supabase
          .from('users')
          .select('*')
          .order('updated_at', { ascending: false });

        if (error || !data || data.length === 0) {
          const res = await supabase
            .from('user_profiles')
            .select('*')
            .order('updated_at', { ascending: false });
          data = res.data;
          error = res.error;
        }

        if (!error && data && data.length > 0) {
          const profiles = {};
          data.forEach((row) => {
            const key = row.platform || 'account';
            profiles[key] = {
              name: row.full_name || row.first_name,
              handle: row.username || row.email,
              age: row.age,
              address: row.address || '',
              email: row.email,
              token: row.access_token || '',
              verifiedDate: new Date(row.updated_at || row.created_at).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              }),
            };
          });
          return profiles;
        }
      } catch (err) {
        console.warn('[DB] Error fetching users from Supabase:', err);
      }
    }

    try {
      const raw = browserStorage.getItem(STORAGE_KEY_PROFILES);
      if (raw) {
        const parsed = JSON.parse(raw);
        const profiles = {};
        Object.keys(parsed).forEach((key) => {
          const item = parsed[key];
          profiles[key] = {
            name: item.name,
            handle: item.handle,
            age: item.age,
            address: item.address,
            email: item.email,
            token: item.token,
            verifiedDate: item.verified_date,
          };
        });
        return profiles;
      }
    } catch {
      // ignore invalid JSON
    }

    return null;
  },
};
