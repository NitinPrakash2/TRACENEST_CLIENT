import { toast } from './toast';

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
  const refreshToken = localStorage.getItem('refreshToken');
  if (!refreshToken) return null;

  if (!refreshPromise) {
    refreshPromise = fetch(`${BASE_URL}/api/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    })
      .then(async (res) => {
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.success || !json.data?.idToken) return null;
        localStorage.setItem('idToken', json.data.idToken);
        if (json.data.refreshToken) {
          localStorage.setItem('refreshToken', json.data.refreshToken);
        }
        return json.data.idToken;
      })
      .catch(() => null)
      .finally(() => {
        refreshPromise = null;
      });
  }

  return refreshPromise;
}

export async function apiRequest(endpoint, options = {}, _retried = false) {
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
      return cached.data;
    }
    // Deduplicate identical simultaneous GET requests
    if (inFlightGets.has(cacheKey)) {
      return inFlightGets.get(cacheKey);
    }
  }

  const exec = (async () => {
    const res = await fetch(`${BASE_URL}${endpoint}`, {
      cache: 'no-store',
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });

    if (res.status === 401 && !_retried && !endpoint.startsWith('/api/auth/')) {
      const freshToken = await tryRefreshToken();
      if (freshToken) {
        return apiRequest(endpoint, options, true);
      }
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

    if (isGet) {
      getCache.set(cacheKey, {
        data: json.data,
        expiresAt: Date.now() + GET_CACHE_TTL_MS,
      });
    }

    return json.data;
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
