/**
 * Tab-scoped session persistence using sessionStorage (NEVER localStorage).
 *
 * Why this exists:
 * - Preserves the authenticated session across page reloads (F5) within the
 *   same browser tab, even when the frontend (e.g. Vercel) and backend
 *   (e.g. Railway) are hosted on different origins where SameSite=Lax refresh
 *   cookies are not sent cross-site.
 * - Cleared automatically when the browser tab closes or on explicit logout.
 * - Stores only the short-lived access token with its expiry timestamp;
 *   passwords and refresh tokens are never stored here.
 */

const TAB_SESSION_KEY = 'dispenser_tab_session_v1';

export interface TabSessionSnapshot {
  accessToken: string;
  expiresAtMs: number;
  mode: 'mock' | 'http';
}

export function loadTabSession(expectedMode: 'mock' | 'http'): TabSessionSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(TAB_SESSION_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;

    const record = parsed as Record<string, unknown>;
    if (
      typeof record.accessToken !== 'string' ||
      record.accessToken.length === 0 ||
      typeof record.expiresAtMs !== 'number' ||
      record.mode !== expectedMode
    ) {
      clearTabSession();
      return null;
    }

    if (record.expiresAtMs <= Date.now()) {
      clearTabSession();
      return null;
    }

    return {
      accessToken: record.accessToken,
      expiresAtMs: record.expiresAtMs,
      mode: expectedMode,
    };
  } catch {
    clearTabSession();
    return null;
  }
}

export function saveTabSession(
  accessToken: string,
  expiresInSec: number,
  mode: 'mock' | 'http'
): void {
  if (typeof window === 'undefined') return;
  try {
    const snapshot: TabSessionSnapshot = {
      accessToken,
      expiresAtMs: Date.now() + Math.max(1, expiresInSec) * 1000,
      mode,
    };
    window.sessionStorage.setItem(TAB_SESSION_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota or restricted browsing errors
  }
}

export function clearTabSession(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(TAB_SESSION_KEY);
  } catch {
    // Ignore restricted browsing errors
  }
}
