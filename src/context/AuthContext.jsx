import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signOut,
} from 'firebase/auth';
import { auth } from '../lib/firebase';
import { apiRequest, clearSession, getStoredUser } from '../lib/api';

const AuthContext = createContext(null);
const BROWSER_SESSION_COOKIE = 'tn_browser_session';
const BROWSER_SESSION_KEY = 'tn_browser_session_active';

function hasBrowserSessionCookie() {
  return document.cookie
    .split(';')
    .some((part) => part.trim().startsWith(`${BROWSER_SESSION_COOKIE}=1`));
}

function setBrowserSessionMarker() {
  // Session cookie (no max-age/expires): shared across ALL tabs, auto-deleted when Chrome closes
  document.cookie = `${BROWSER_SESSION_COOKIE}=1; path=/; SameSite=Lax`;
  sessionStorage.setItem(BROWSER_SESSION_KEY, '1');
}

function clearBrowserSessionMarker() {
  document.cookie = `${BROWSER_SESSION_COOKIE}=; path=/; SameSite=Lax; max-age=0`;
  sessionStorage.removeItem(BROWSER_SESSION_KEY);
}

export function isValidJwtToken(token) {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  try {
    const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
    if (payload?.exp && payload.exp * 1000 <= Date.now()) return false;
    return true;
  } catch {
    return false;
  }
}

function readInitialAuthState() {
  // Shared across tabs via session cookie; closing Chrome wipes both cookie & sessionStorage -> auto logout!
  const hasActiveBrowserSession =
    hasBrowserSessionCookie() || sessionStorage.getItem(BROWSER_SESSION_KEY) === '1';
  const storedToken = localStorage.getItem('idToken') || '';

  if (!hasActiveBrowserSession || !isValidJwtToken(storedToken)) {
    clearBrowserSessionMarker();
    localStorage.removeItem('idToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    localStorage.removeItem('activeRepoId');
    return { token: '', user: null };
  }

  return { token: storedToken, user: getStoredUser() };
}

export function AuthProvider({ children }) {
  const [initial] = useState(() => readInitialAuthState());
  const [user, setUser] = useState(initial.user);
  const [token, setToken] = useState(initial.token);
  const [authLoading, setAuthLoading] = useState(() => {
    return sessionStorage.getItem('tn_oauth_pending') === '1';
  });

  const setSession = useCallback(({ idToken, refreshToken, user: nextUser }) => {
    setBrowserSessionMarker();
    if (idToken && isValidJwtToken(idToken)) {
      localStorage.setItem('idToken', idToken);
      setToken(idToken);
    }
    if (refreshToken) {
      localStorage.setItem('refreshToken', refreshToken);
    }
    if (nextUser) {
      localStorage.setItem('user', JSON.stringify(nextUser));
      setUser(nextUser);
    }
    // Warm repositories cache immediately so /repositories renders instantaneously after login
    apiRequest('/api/repositories', { silent: true }).catch(() => {});
  }, []);

  const logout = useCallback(async () => {
    sessionStorage.removeItem('tn_oauth_pending');
    clearBrowserSessionMarker();
    clearSession();
    // Instant local state clear so UI switches immediately with zero lag
    setToken('');
    setUser(null);
    await signOut(auth).catch(() => {});
  }, []);

  const completeFirebaseAuth = useCallback(async (firebaseUser) => {
    if (!firebaseUser) return null;
    const idToken = await firebaseUser.getIdToken();
    const fallbackUser = {
      firebase_uid: firebaseUser.uid,
      email: firebaseUser.email || null,
      display_name:
        firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Developer',
      photo_url: firebaseUser.photoURL || null,
      role: 'developer',
    };

    // Mark active browser session (shared across tabs, cleared automatically when Chrome is closed)
    setBrowserSessionMarker();
    sessionStorage.removeItem('tn_oauth_pending');

    // Instant state hydration so the user navigates to /repositories immediately (< 50ms)
    localStorage.setItem('idToken', idToken);
    setToken(idToken);
    setUser((prev) => {
      const next = prev && prev.email === fallbackUser.email ? prev : fallbackUser;
      localStorage.setItem('user', JSON.stringify(next));
      return next;
    });

    // Warm repositories cache immediately in parallel with cookie sync (non-blocking)
    apiRequest('/api/repositories', { silent: true }).catch(() => {});
    apiRequest('/api/auth/session', {
      method: 'POST',
      silent: true,
      body: JSON.stringify({ idToken }),
    })
      .then(() => apiRequest('/api/auth/me', { skipCache: true, silent: true }))
      .then((data) => {
        if (data?.user) {
          const enriched = { ...data.user, role: data?.role || data.user.role || 'developer' };
          localStorage.setItem('user', JSON.stringify(enriched));
          setUser(enriched);
        }
      })
      .catch(() => {});

    return fallbackUser;
  }, []);

  const refreshUser = useCallback(async () => {
    const current = localStorage.getItem('idToken');
    if (!current || !isValidJwtToken(current)) return null;
    try {
      const data = await apiRequest('/api/auth/me', { skipCache: true, silent: true });
      if (data?.user) {
        const enriched = { ...data.user, role: data?.role || data.user.role || 'developer' };
        localStorage.setItem('user', JSON.stringify(enriched));
        setUser(enriched);
        return enriched;
      }
    } catch {
      // handled by api.js 401 auto-refresh / redirect
    }
    return null;
  }, []);

  // Root-level OAuth redirect + Firebase session listener (survives route changes)
  useEffect(() => {
    let active = true;

    getRedirectResult(auth)
      .then(async (result) => {
        if (!active) return;
        if (result?.user) {
          await completeFirebaseAuth(result.user);
        }
      })
      .catch(() => {
        sessionStorage.removeItem('tn_oauth_pending');
      })
      .finally(() => {
        if (active) {
          sessionStorage.removeItem('tn_oauth_pending');
          setAuthLoading(false);
        }
      });

    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!active) return;
      if (fbUser && sessionStorage.getItem('tn_oauth_pending') === '1') {
        try {
          await completeFirebaseAuth(fbUser);
        } catch {
          // ignore transient sync error
        } finally {
          if (active) {
            sessionStorage.removeItem('tn_oauth_pending');
            setAuthLoading(false);
          }
        }
      }
    });

    const fallbackTimer = setTimeout(() => {
      if (active) {
        sessionStorage.removeItem('tn_oauth_pending');
        setAuthLoading(false);
      }
    }, 2500);

    return () => {
      active = false;
      unsub();
      clearTimeout(fallbackTimer);
    };
  }, [completeFirebaseAuth]);

  // Re-sync auth immediately on bfcache restore (e.g. pressing Back after logout)
  useEffect(() => {
    function handlePageShow(e) {
      if (!e.persisted) return;
      const next = readInitialAuthState();
      setToken(next.token);
      setUser(next.user);
    }
    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, []);

  // Cross-tab auth sync (logging out in one tab logs out all tabs)
  useEffect(() => {
    function handleStorage(e) {
      if (e.key === 'idToken') {
        const next = e.newValue || '';
        setToken(isValidJwtToken(next) ? next : '');
        if (!next) setUser(null);
      }
      if (e.key === 'user') {
        try {
          setUser(e.newValue ? JSON.parse(e.newValue) : null);
        } catch {
          setUser(null);
        }
      }
    }
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const isAuthenticated = isValidJwtToken(token);

  const value = useMemo(
    () => ({
      user,
      token,
      role: user?.role || 'developer',
      isAuthenticated,
      authLoading,
      setSession,
      completeFirebaseAuth,
      refreshUser,
      logout,
    }),
    [user, token, isAuthenticated, authLoading, setSession, completeFirebaseAuth, refreshUser, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an <AuthProvider>');
  }
  return ctx;
}
