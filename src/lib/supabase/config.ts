/**
 * ReServe Version 2 — Supabase Configuration Helper
 * Reads live runtime connection status from /src/lib/supabase/client.ts.
 */
import { getCachedRuntimeConfig } from './client';

export type DataSourceMode = 'demo' | 'supabase';

export interface SupabaseReadinessStatus {
  mode: DataSourceMode;
  configured: boolean;
  projectUrlConfigured: boolean;
  publishableKeyConfigured: boolean;
  mapsConfigured: boolean;
  schemaPath: string;
}

export function getSupabaseReadiness(): SupabaseReadinessStatus {
  const cfg = getCachedRuntimeConfig();
  return {
    mode: cfg.supabaseConfigured ? 'supabase' : 'demo',
    configured: cfg.supabaseConfigured,
    projectUrlConfigured: Boolean(cfg.supabaseUrl),
    publishableKeyConfigured: Boolean(cfg.supabasePublishableKey),
    mapsConfigured: cfg.mapsConfigured,
    schemaPath: 'supabase/migrations/20261211_001_reserve_v2_schema.sql',
  };
}

export const demoRepositoryAdapter = {
  source: 'demo' as const,
  getStorageKey: (entity: string) => `reserve_v2_sample_${entity}`,
};
