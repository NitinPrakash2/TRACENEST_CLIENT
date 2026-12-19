import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../lib/api';
import '../styles/register.css';

export default function RegisterPage() {
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // 2. Uske neeche handleSubmit function paste kar (jo pichhle msg me diya)

  // 3. Uske neeche return ( ... ) paste kar (jo abhi diya)
  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiRequest('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ displayName, email, password }),
      });

      if (data.tokens?.idToken) {
        localStorage.setItem('idToken', data.tokens.idToken);
        localStorage.setItem('refreshToken', data.tokens.refreshToken);
      }
      localStorage.setItem('user', JSON.stringify(data.user));
      navigate('/repositories');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }
  return (
    <div className="register-page">
      <div className="register-glow" />

      <div className="register-card">
        <h1 className="register-title">Create your account</h1>
        <p className="register-subtitle">
          Start understanding your codebase with TraceNest.
        </p>

        {error && <div className="register-error">{error}</div>}

        <form onSubmit={handleSubmit} className="register-form">
          <div>
            <label className="register-label">Full name</label>
            <input
              type="text"
              required
              placeholder="Your Name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="register-input"
            />
          </div>

          <div>
            <label className="register-label">Email</label>
            <input
              type="email"
              required
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="register-input"
            />
          </div>

          <div>
            <label className="register-label">Password</label>
            <input
              type="password"
              required
              minLength={6}
              placeholder="Minimum 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="register-input"
            />
          </div>

          <button type="submit" disabled={loading} className="register-submit">
            {loading ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="register-footer">
          Already have an account?{' '}
          <Link to="/login" className="register-link">Log in</Link>
        </p>
      </div>
    </div>
  );
}