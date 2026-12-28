import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signOut,
} from 'firebase/auth';
import { auth } from '../lib/firebase';
import { apiRequest, clearSession, getStoredUser } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getStoredUser());
  const [token, setToken] = useState(() => localStorage.getItem('idToken') || '');
  const [authLoading, setAuthLoading] = useState(() => {
    // Show brief hydration gate only when returning from an OAuth redirect
    return sessionStorage.getItem('tn_oauth_pending') === '1';
  });

  const setSession = useCallback(({ idToken, refreshToken, user: nextUser }) => {
    if (idToken) {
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
  }, []);

  const logout = useCallback(async () => {
    sessionStorage.removeItem('tn_oauth_pending');
    clearSession();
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

    // Instant state hydration so the user navigates to /repositories immediately (< 50ms)
    localStorage.setItem('idToken', idToken);
    setToken(idToken);
    setUser((prev) => {
      const next = prev && prev.email === fallbackUser.email ? prev : fallbackUser;
      localStorage.setItem('user', JSON.stringify(next));
      return next;
    });
    sessionStorage.removeItem('tn_oauth_pending');

    // Sync HttpOnly secure session cookie + full Supabase user/role in the background (non-blocking)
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
    if (!localStorage.getItem('idToken')) return null;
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

  // Root-level OAuth redirect + Firebase IndexedDB session listener (survives route changes!)
  useEffect(() => {
    let active = true;
    const oauthPending = sessionStorage.getItem('tn_oauth_pending') === '1';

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
        if (active && !oauthPending) setAuthLoading(false);
      });

    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!active) return;
      if (fbUser && (sessionStorage.getItem('tn_oauth_pending') === '1' || !localStorage.getItem('idToken'))) {
        try {
          await completeFirebaseAuth(fbUser);
        } catch {
          // ignore transient sync error
        }
      }
      if (active && oauthPending) {
        sessionStorage.removeItem('tn_oauth_pending');
        setAuthLoading(false);
      }
    });

    // Safety release so loading gate never hangs
    const fallbackTimer = setTimeout(() => {
      if (active) {
        sessionStorage.removeItem('tn_oauth_pending');
        setAuthLoading(false);
      }
    }, 6000);

    return () => {
      active = false;
      unsub();
      clearTimeout(fallbackTimer);
    };
  }, [completeFirebaseAuth]);

  // Cross-tab auth state sync (logging out in one tab logs out all tabs)
  useEffect(() => {
    function handleStorage(e) {
      if (e.key === 'idToken') {
        setToken(e.newValue || '');
        if (!e.newValue) setUser(null);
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

  const value = useMemo(
    () => ({
      user,
      token,
      role: user?.role || 'developer',
      isAuthenticated: Boolean(token),
      authLoading,
      setSession,
      completeFirebaseAuth,
      refreshUser,
      logout,
    }),
    [user, token, authLoading, setSession, completeFirebaseAuth, refreshUser, logout]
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
