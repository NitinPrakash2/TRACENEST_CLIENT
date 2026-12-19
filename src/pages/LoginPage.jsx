import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Network, Mail, Lock, Eye, EyeOff, ArrowRight, AlertCircle, Loader2 } from 'lucide-react';
import { apiRequest } from '../lib/api';
import '../styles/login.css';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider, githubProvider } from '../lib/firebase';

export default function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    async function handleProviderLogin(provider) {
  setError('');
  setLoading(true);
  try {
    const result = await signInWithPopup(auth, provider);
    const idToken = await result.user.getIdToken();

    localStorage.setItem('idToken', idToken);

    const data = await apiRequest('/api/auth/me');
    localStorage.setItem('user', JSON.stringify(data.user));

    navigate('/repositories');
  } catch (err) {
    setError(err.message);
  } finally {
    setLoading(false);
  }
}
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const data = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });

      localStorage.setItem('idToken', data.idToken);
      localStorage.setItem('refreshToken', data.refreshToken);
      localStorage.setItem('user', JSON.stringify(data.user));

      navigate('/repositories');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }
  async function handleProviderLogin(provider) {
    setError('');
    setLoading(true);
    try {
      const result = await signInWithPopup(auth, provider); // Google/GitHub popup khulega
      const idToken = await result.user.getIdToken();       // Firebase token niklega
      localStorage.setItem('idToken', idToken);             // LocalStorage me save

      const data = await apiRequest('/api/auth/me');        // Backend -> Supabase sync
      localStorage.setItem('user', JSON.stringify(data.user));
      navigate('/repositories');                            // Next page pe bhej do
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }
  return (
    <div className="login-page">
      <div className="login-glow" />

      <div className="login-card">
        <Link to="/" className="login-logo">
          <div className="login-logo-icon">
            <Network size={20} strokeWidth={2.2} />
          </div>
          <span className="text-xl font-bold tracking-tight text-neutral-950">
            TraceNest
          </span>
        </Link>

        <h1 className="login-title">Welcome back</h1>
        <p className="login-subtitle">
          Log in to explore your codebase, APIs, and change impact.
        </p>

        {error && (
          <div className="login-error">
            <AlertCircle size={16} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="login-form">
          <div>
            <label className="login-label" htmlFor="email">Email address</label>
            <div className="login-input-wrap">
              <Mail size={16} className="login-input-icon" />
              <input
                id="email"
                type="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="login-input"
              />
            </div>
          </div>

          <div>
            <label className="login-label" htmlFor="password">Password</label>
            <div className="login-input-wrap">
              <Lock size={16} className="login-input-icon" />
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                required
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="login-input"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="login-eye-btn"
                aria-label="Toggle password visibility"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button type="submit" disabled={loading} className="login-submit">
            {loading ? (
              <>
                <Loader2 size={16} className="animate-spin" /> Logging in...
              </>
            ) : (
              <>
                Log in <ArrowRight size={16} />
              </>
            )}
          </button>
        </form>

        <div className="login-divider">
  <span>or continue with</span>
</div>

<div className="login-social-group">
  <button
    type="button"
    disabled={loading}
    onClick={() => handleProviderLogin(googleProvider)}
    className="login-social-btn"
  >
    Google
  </button>
  <button
    type="button"
    disabled={loading}
    onClick={() => handleProviderLogin(githubProvider)}
    className="login-social-btn"
  >
    GitHub
  </button>
</div>

        <p className="login-footer">
          Don&apos;t have an account?{' '}
          <Link to="/register" className="login-link">
            Create one
          </Link>
        </p>
      </div>
    </div>
  );
}