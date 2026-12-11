import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { SupabaseConnectionState } from '../../types/reserve';

export interface RuntimePublicConfig {
  supabaseUrl: string;
  supabasePublishableKey: string;
  googleMapsApiKey: string;
  appUrl?: string;
  supabaseConfigured: boolean;
  mapsConfigured: boolean;
  aiConfigured?: boolean;
}

export interface SupabaseInitResult {
  client: SupabaseClient | null;
  state: SupabaseConnectionState;
  config: RuntimePublicConfig;
  message: string;
}

let cachedClient: SupabaseClient | null = null;
let cachedConfig: RuntimePublicConfig | null = null;

function normalizeSupabaseUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    const cleanedPath = parsed.pathname
      .replace(/\/(rest|auth|storage|realtime)\/v1\/?$/i, '')
      .replace(/\/+$/, '');
    return `${parsed.origin}${cleanedPath}`;
  } catch {
    return trimmed
      .replace(/\/(rest|auth|storage|realtime)\/v1\/?$/i, '')
      .replace(/\/+$/, '');
  }
}

function readBuildEnvConfig(): RuntimePublicConfig {
  const supabaseUrl = normalizeSupabaseUrl(
    (import.meta.env.VITE_SUPABASE_URL as string | undefined) || '',
  );
  const supabasePublishableKey = (
    (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) ||
    (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ||
    ''
  ).trim();
  const googleMapsApiKey =
    (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() || '';

  return {
    supabaseUrl,
    supabasePublishableKey,
    googleMapsApiKey,
    supabaseConfigured: Boolean(supabaseUrl && supabasePublishableKey),
    mapsConfigured: Boolean(googleMapsApiKey),
  };
}

export async function fetchRuntimeConfig(): Promise<RuntimePublicConfig> {
  if (cachedConfig) return cachedConfig;
  try {
    const res = await fetch('/api/config', { cache: 'no-store' });
    if (res.ok) {
      const raw = (await res.json()) as RuntimePublicConfig;
      const normalized: RuntimePublicConfig = {
        ...raw,
        supabaseUrl: normalizeSupabaseUrl(raw.supabaseUrl || ''),
      };
      cachedConfig = normalized;
      return normalized;
    }
  } catch {
    // Fallback to Vite build-time env variables if API route is unavailable
  }
  const fallback = readBuildEnvConfig();
  cachedConfig = fallback;
  return fallback;
}

export function getSupabaseClient(): SupabaseClient | null {
  return cachedClient;
}

export function getCachedRuntimeConfig(): RuntimePublicConfig {
  return cachedConfig || readBuildEnvConfig();
}

export async function initializeSupabase(): Promise<SupabaseInitResult> {
  const config = await fetchRuntimeConfig();

  if (!config.supabaseConfigured) {
    return {
      client: null,
      state: 'unconfigured',
      config,
      message:
        'SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY are not yet configured in environment secrets. Sample Demo Preview mode is available until connected.',
    };
  }

  try {
    if (!cachedClient) {
      cachedClient = createClient(config.supabaseUrl, config.supabasePublishableKey, {
        auth: {
          flowType: 'pkce',
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      });
    }

    // Verify connectivity and check if V2 tables exist
    const { error } = await cachedClient
      .from('profiles')
      .select('id', { count: 'exact', head: true });

    if (error) {
      const code = error.code || '';
      if (
        code === '42P01' ||
        code === 'PGRST205' ||
        /relation .* does not exist|Could not find the table/i.test(error.message)
      ) {
        return {
          client: cachedClient,
          state: 'schema_pending',
          config,
          message:
            'Connected to Supabase project, but Version 2 tables are not yet applied. Run /supabase/migrations/20261211_001_reserve_v2_schema.sql in Supabase SQL Editor.',
        };
      }
      // Permission errors on unauthenticated head check can still indicate healthy connection with RLS
      if (code === '42501' || /permission denied|JWT/i.test(error.message)) {
        return {
          client: cachedClient,
          state: 'connected',
          config,
          message: 'Connected to Supabase PostgreSQL, Auth, Storage, and Realtime.',
        };
      }
      return {
        client: cachedClient,
        state: 'error',
        config,
        message: `Supabase check returned: ${error.message}`,
      };
    }

    return {
      client: cachedClient,
      state: 'connected',
      config,
      message: 'Connected to Supabase PostgreSQL, Auth, Storage, and Realtime.',
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Network error connecting to Supabase.';
    return {
      client: null,
      state: 'error',
      config,
      message: msg,
    };
  }
}

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5MB

export async function uploadFoodImage(
  file: File,
  userId: string,
): Promise<{ url?: string; error?: string }> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return { error: 'Please upload a JPEG, PNG, or WebP food image.' };
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return { error: 'Image must be smaller than 5 MB.' };
  }

  const client = getSupabaseClient();
  if (!client) {
    // Isolated local preview fallback only when Supabase is unconfigured
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve({ url: String(reader.result || '') });
      reader.onerror = () => resolve({ error: 'Failed to read selected image.' });
      reader.readAsDataURL(file);
    });
  }

  const safeExt = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
  const storagePath = `${userId}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${safeExt}`;

  const { error: uploadError } = await client.storage
    .from('food-images')
    .upload(storagePath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type,
    });

  if (uploadError) {
    return { error: `Image upload failed: ${uploadError.message}` };
  }

  const { data } = client.storage.from('food-images').getPublicUrl(storagePath);
  return { url: data.publicUrl };
}
