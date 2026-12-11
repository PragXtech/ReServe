import type { UserRole } from '../../types/reserve';

const VALID_ROLES = new Set<UserRole>(['donor', 'ngo', 'delivery', 'buyer']);

export function isValidUserRole(value: unknown): value is UserRole {
  return typeof value === 'string' && VALID_ROLES.has(value as UserRole);
}

export function isLocalhostOrigin(origin: string): boolean {
  try {
    const { hostname } = new URL(origin);
    return (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '::1' ||
      hostname === '0.0.0.0'
    );
  } catch {
    return false;
  }
}

function normalizeOrigin(raw?: string | null): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.origin;
  } catch {
    return '';
  }
}

/**
 * Dynamically resolves the public base URL of the running ReServe app.
 * - Prefers the live browser origin when running on a non-localhost domain
 *   (supports dev, preview/shared Cloud Run URLs, and custom domains seamlessly).
 * - When the browser origin is local, prefers the server-provided public APP_URL
 *   if configured so email links never accidentally point to localhost:3000.
 * - Never hardcodes localhost:3000.
 */
export function getAppBaseUrl(serverAppUrl?: string | null): string {
  const browserOrigin =
    typeof window !== 'undefined' ? normalizeOrigin(window.location.origin) : '';
  const configuredOrigin = normalizeOrigin(serverAppUrl);

  if (browserOrigin && !isLocalhostOrigin(browserOrigin)) {
    return browserOrigin;
  }

  if (configuredOrigin && !isLocalhostOrigin(configuredOrigin)) {
    return configuredOrigin;
  }

  return browserOrigin || configuredOrigin;
}

/**
 * Strict open-redirect guard: only allows relative in-app paths starting with a single '/'.
 */
export function sanitizeInternalPath(path?: string | null): string | null {
  if (!path || typeof path !== 'string') return null;
  const trimmed = path.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return null;
  }
  return trimmed;
}

/**
 * Builds the dynamic Supabase Auth confirmation / recovery callback URL.
 */
export function getAuthCallbackUrl(serverAppUrl?: string | null, nextPath?: string): string {
  const baseUrl = getAppBaseUrl(serverAppUrl);
  const safeNext = sanitizeInternalPath(nextPath);
  const callbackPath = safeNext
    ? `/auth/callback?next=${encodeURIComponent(safeNext)}`
    : '/auth/callback';

  return baseUrl ? `${baseUrl}${callbackPath}` : callbackPath;
}
