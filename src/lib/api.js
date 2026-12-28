import { toast } from './toast';
import { auth } from './firebase';

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

// Fast in-memory GET cache (2 min) + in-flight request deduplication for instant page switches
const GET_CACHE_TTL_MS = 120 * 1000;
const getCache = new Map();
const inFlightGets = new Map();

export function invalidateApiCache(prefix = '') {
  if (!prefix) {
    getCache.clear();
    return;
  }
  for (const key of getCache.keys()) {
    if (key.includes(prefix)) getCache.delete(key);
  }
}

let refreshPromise = null;

async function tryRefreshToken() {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      // 1. If signed in via Firebase popup (Google/GitHub), force-refresh via Firebase SDK
      if (auth?.currentUser) {
        try {
          const freshIdToken = await auth.currentUser.getIdToken(true);
          if (freshIdToken) {
            localStorage.setItem('idToken', freshIdToken);
            // Sync fresh HttpOnly cookie on server (non-blocking)
            fetch(`${BASE_URL}/api/auth/session`, {
              method: 'POST',
              credentials: 'include',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ idToken: freshIdToken }),
            }).catch(() => {});
            return freshIdToken;
          }
        } catch {
          // fall through to backend refresh token endpoint
        }
      }

      // 2. Otherwise use backend refresh endpoint (reads body OR HttpOnly tn_refresh_token cookie)
      const refreshToken = localStorage.getItem('refreshToken');
      try {
        const res = await fetch(`${BASE_URL}/api/auth/refresh`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(refreshToken ? { refreshToken } : {}),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.success || !json.data?.idToken) return null;
        localStorage.setItem('idToken', json.data.idToken);
        if (json.data.refreshToken) {
          localStorage.setItem('refreshToken', json.data.refreshToken);
        }
        return json.data.idToken;
      } catch {
        return null;
      }
    })().finally(() => {
      refreshPromise = null;
    });
  }

  return refreshPromise;
}

export async function apiRequest(endpoint, options = {}, _retried = false) {
  const result = await apiRequestWithMeta(endpoint, options, _retried);
  return result.data;
}

export async function apiRequestWithMeta(endpoint, options = {}, _retried = false) {
  const method = (options.method || 'GET').toUpperCase();
  const isGet = method === 'GET';
  const bypassCache = options.cache === 'no-store' || options.skipCache === true;
  const token = localStorage.getItem('idToken');
  const cacheKey = `${token?.slice(-12) || 'anon'}:${endpoint}`;

  // Any mutation clears cached GETs so UI always stays live & accurate
  if (!isGet) {
    getCache.clear();
  }

  // Serve instant cached GET response if fresh
  if (isGet && !bypassCache) {
    const cached = getCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.payload;
    }
    // Deduplicate identical simultaneous GET requests
    if (inFlightGets.has(cacheKey)) {
      return inFlightGets.get(cacheKey);
    }
  }

  const exec = (async () => {
    const isHeavy = /\/(assistant|analyze|prs|bugs|tests|impact)\b/i.test(endpoint);
    const timeoutMs = options.timeoutMs || (isHeavy ? 60_000 : 25_000);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    let res;
    try {
      res = await fetch(`${BASE_URL}${endpoint}`, {
        cache: 'no-store',
        credentials: 'include',
        ...options,
        signal: options.signal || controller.signal,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...options.headers,
        },
      });
    } catch (err) {
      if (err?.name === 'AbortError') {
        const msg = `Request timed out after ${Math.round(timeoutMs / 1000)}s. Please try again.`;
        if (!options.silent) toast.error(msg, 'Timeout');
        throw new Error(msg);
      }
      throw err;
    } finally {
      clearTimeout(timeoutId);
    }

    if (res.status === 401 && !_retried && !endpoint.startsWith('/api/auth/')) {
      const freshToken = await tryRefreshToken();
      if (freshToken) {
        return apiRequestWithMeta(endpoint, options, true);
      }
      // Session truly expired — clear state and redirect cleanly to login
      clearSession();
      if (!options.silent) {
        toast.warning('Your session expired. Please log in again.', 'Session Expired');
      }
      if (window.location.pathname !== '/login') {
        window.location.replace('/login');
      }
      throw new Error('Your session expired. Please log in again.');
    }

    const json = await res.json().catch(() => null);

    if (!res.ok || !json?.success) {
      const errMsg = json?.error?.message || `Request failed (${res.status})`;
      if (!options.silent) {
        if (res.status === 404 && /No matching/i.test(errMsg)) {
          toast.warning(errMsg, 'Not Found');
        } else if (!endpoint.includes('/health/stats')) {
          toast.error(errMsg);
        }
      }
      throw new Error(errMsg);
    }

    // Automatically fire dynamic success toast for every real backend mutation action!
    if (!isGet && !options.silent && !endpoint.includes('/assistant/ask') && !endpoint.includes('/auth/refresh')) {
      const msg = json.message && json.message !== 'OK' ? json.message : 'Action completed successfully';
      toast.success(msg);
    }

    const payload = { data: json.data, meta: json.meta || null };
    if (isGet) {
      getCache.set(cacheKey, {
        payload,
        expiresAt: Date.now() + GET_CACHE_TTL_MS,
      });
    }

    return payload;
  })();

  if (isGet && !bypassCache) {
    inFlightGets.set(cacheKey, exec);
    exec.finally(() => inFlightGets.delete(cacheKey));
  }

  return exec;
}

export function clearSession() {
  getCache.clear();
  inFlightGets.clear();
  fetch(`${BASE_URL}/api/auth/logout`, {
    method: 'POST',
    credentials: 'include',
  }).catch(() => {});
  localStorage.removeItem('idToken');
  localStorage.removeItem('refreshToken');
  localStorage.removeItem('user');
  localStorage.removeItem('activeRepoId');
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem('user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
