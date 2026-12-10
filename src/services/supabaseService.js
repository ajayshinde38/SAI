import { createClient } from '@supabase/supabase-js';

const STORAGE_KEY_AURA = 'spiritualize_user_aura';
const STORAGE_KEY_AURAS_LIST = 'spiritualize_user_auras_list';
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

const normalizeDescriptor = (input) => {
  if (!input) return null;
  if (input instanceof Float32Array) return Array.from(input);
  if (Array.isArray(input) && input.length === 128) return input;
  if (typeof input === 'object' && !Array.isArray(input) && input.descriptor) {
    return normalizeDescriptor(input.descriptor);
  }
  if (typeof input === 'string') {
    try {
      return normalizeDescriptor(JSON.parse(input));
    } catch {
      return null;
    }
  }
  return null;
};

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
      const { error } = await supabase.from('face_descriptors').select('id').limit(1);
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

  async saveAuraScan({
    image,
    signature,
    frequency = '432Hz - 963Hz',
    resonanceScore = 98.4,
  }) {
    const vector = normalizeDescriptor(signature);
    const record = {
      id: `aura_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      image,
      signature,
      frequency,
      resonance_score: resonanceScore,
      created_at: new Date().toISOString(),
    };

    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(STORAGE_KEY_AURA, JSON.stringify(record));
        const rawList = window.localStorage.getItem(STORAGE_KEY_AURAS_LIST);
        const list = rawList ? JSON.parse(rawList) : [];
        list.unshift({ ...record, image: null });
        window.localStorage.setItem(STORAGE_KEY_AURAS_LIST, JSON.stringify(list.slice(0, 10)));
      }
      await asyncStorageShim.setItem(STORAGE_KEY_AURA, JSON.stringify(record));
    } catch (err) {
      console.warn('Local storage cache error:', err);
    }

    if (isSupabaseConfigured && supabase) {
      try {
        if (image && typeof image === 'string' && image.startsWith('data:image')) {
          try {
            const match = image.match(/data:(image\/\w+);base64,/);
            const mime = match ? match[1] : 'image/jpeg';
            const b64 = image.replace(/^data:image\/\w+;base64,/, '');
            const raw = atob(b64);
            const bytes = new Uint8Array(raw.length);
            for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
            const blob = new Blob([bytes], { type: mime });
            const fileName = `scan_${Date.now()}_${Math.random().toString(36).substring(2, 6)}.jpg`;
            await supabase.storage
              .from('aura_scans')
              .upload(fileName, blob, { contentType: mime, upsert: true });
          } catch (uploadErr) {
            console.warn('[DB Storage] Upload image error:', uploadErr);
          }
        }

        const payload = {
          user_id: record.user_id || 'a0a0a0a0-8888-4444-9999-000000000001',
          embedding: vector && vector.length === 128 ? JSON.stringify(vector) : null,
          device: 'web',
        };
        const { data, error } = await supabase
          .from('face_descriptors')
          .upsert([payload], { onConflict: 'user_id' })
          .select();

        if (error) {
          console.warn('Supabase insert aura error:', error.message);
          return { success: true, source: 'local', data: record };
        }
        return { success: true, source: 'supabase', data: data[0] };
      } catch (err) {
        console.warn('Supabase save error:', err);
      }
    }

    return { success: true, source: 'local', data: record };
  },

  async findMatchingAuraScan(signature) {
    if (!signature) return { match: false, score: 0, aura: null };

    const targetVector = normalizeDescriptor(signature);
    if (!targetVector || targetVector.length !== 128) {
      console.warn('[DB] Current descriptor is not a valid 128-D vector');
      return { match: false, score: 0, aura: null };
    }

    const threshold = 0.6;
    let candidates = [];

    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase
          .from('face_descriptors')
          .select('id, user_id, embedding, device, created_at')
          .order('created_at', { ascending: false })
          .limit(100);
        if (!error && data && data.length > 0) {
          candidates = data.map((row) => ({
            id: row.id,
            user_id: row.user_id,
            signature: row.embedding,
            created_at: row.created_at,
          }));
        }
      } catch (err) {
        console.warn('[DB] Supabase fetch error:', err);
      }
    }

    if (candidates.length === 0) {
      try {
        const rawList =
          typeof window !== 'undefined' && window.localStorage
            ? window.localStorage.getItem(STORAGE_KEY_AURAS_LIST)
            : null;
        if (rawList) candidates = JSON.parse(rawList);
      } catch (err) {
        console.warn('[DB] Local storage read error:', err);
      }
    }

    if (candidates.length === 0) {
      return { match: false, score: 0, aura: null };
    }

    const calcDistance = (a, b) => {
      let sum = 0;
      for (let i = 0; i < 128; i++) {
        const diff = (a[i] || 0) - (b[i] || 0);
        sum += diff * diff;
      }
      return Math.sqrt(sum);
    };

    let bestMatch = null;
    let minDistance = Infinity;

    for (const item of candidates) {
      const vec = normalizeDescriptor(item.signature);
      if (!vec || vec.length !== 128) continue;
      const dist = calcDistance(targetVector, vec);
      if (dist < minDistance) {
        minDistance = dist;
        bestMatch = item;
      }
    }

    if (minDistance < threshold && bestMatch) {
      const score = Math.max(0, Math.round((1 - minDistance / threshold) * 100));
      return { match: true, score, aura: bestMatch };
    }

    return { match: false, score: 0, aura: null };
  },

  async clearAuraScans() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(STORAGE_KEY_AURA);
        window.localStorage.removeItem(STORAGE_KEY_AURAS_LIST);
      }
      await asyncStorageShim.removeItem(STORAGE_KEY_AURA);
      await asyncStorageShim.removeItem(STORAGE_KEY_AURAS_LIST);
    } catch (err) {
      console.warn('Error clearing local aura cache:', err);
    }
  },

  async fetchLatestAuraScan() {
    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase
          .from('face_descriptors')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(1);
        if (!error && data && data.length > 0) {
          const row = data[0];
          return {
            source: 'supabase',
            aura: {
              id: row.id,
              signature: row.embedding,
              timestamp: row.created_at,
            },
          };
        }
      } catch (err) {
        console.warn('Error fetching aura from Supabase:', err);
      }
    }

    try {
      const raw = browserStorage.getItem(STORAGE_KEY_AURA) || (await asyncStorageShim.getItem(STORAGE_KEY_AURA));
      if (raw) {
        return { source: 'local', aura: JSON.parse(raw) };
      }
    } catch (err) {
      console.warn('Error reading local aura:', err);
    }

    return { source: 'none', aura: null };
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
        title: 'Quantum Resonance Check',
        desc: 'Perform daily aura resonance scan to unlock tier 2 bonuses.',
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
    let auraImage = userProfile.auraImage || null;
    if (!auraImage) {
      try {
        const latest = await this.fetchLatestAuraScan();
        if (latest?.aura?.image) auraImage = latest.aura.image;
      } catch (err) {
        console.warn('Error fetching latest aura image:', err);
      }
    }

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
      aura_image: auraImage,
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
              aura_image_url: auraImage,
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
              auraImage: row.aura_image_url || '',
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
            auraImage: item.aura_image,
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
