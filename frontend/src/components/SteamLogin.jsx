import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';

function SteamLogin() {
  const [inputVal, setInputVal] = useState('');
  const [error, setError]       = useState('');
  const [loading, setLoading]   = useState(false);
  const location  = useLocation();
  const navigate  = useNavigate();

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const errorMsg = params.get('error');
    if (errorMsg === 'authentication_failed') {
      setError('Authentication failed. Please try again.');
    }
  }, [location]);

  const handleLogin = () => {
    const API_BASE = import.meta.env.VITE_API_BASE ?? 'http://localhost:5000';
    window.location.href = `${API_BASE}/api/auth/steam`;
  };

  const handleManualResolve = async (e) => {
    e.preventDefault();
    if (!inputVal) return;
    setError('');
    setLoading(true);
    try {
      const API_BASE = import.meta.env.VITE_API_BASE ?? 'http://localhost:5000';
      const res = await axios.post(`${API_BASE}/api/auth/resolve`, { input: inputVal });
      if (res.data.steamid) {
        navigate(`/stats?steamid=${res.data.steamid}`, { state: { player: res.data } });
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to resolve profile. Please check the URL.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="glass-panel" style={{ textAlign: 'center', margin: '10vh auto', maxWidth: '420px' }}>
      <h2>Welcome Player</h2>

      <>
          <p style={{ margin: '0.75rem 0 1.75rem', color: '#94a3b8' }}>
            Connect your Steam account or provide a public Steam profile to view
            your gaming statistics.
          </p>

          <button className="btn-primary" onClick={handleLogin}>
            Log in with Steam
          </button>

          <div style={{ margin: '1.5rem 0', opacity: 0.5 }}>— OR —</div>

          <form onSubmit={handleManualResolve} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <input
              type="text"
              placeholder="Paste Steam Profile URL or ID..."
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              style={{
                padding: '0.75rem 1rem',
                borderRadius: '8px',
                border: '1px solid rgba(255,255,255,0.15)',
                background: 'rgba(15,23,42,0.6)',
                color: '#f8fafc',
                fontSize: '0.9rem',
              }}
            />
            <button
              type="submit"
              className="btn-primary"
              style={{ background: 'linear-gradient(90deg,#3b82f6,#6366f1)' }}
              disabled={loading}
            >
              {loading ? 'Finding…' : 'View Profile'}
            </button>
            {error && <div style={{ color: '#ef4444', fontSize: '0.875rem' }}>{error}</div>}
          </form>
      </>

      <div style={{
        marginTop: '1.75rem',
        padding: '0.9rem 1rem',
        border: '1px solid rgba(96,165,250,0.3)',
        borderRadius: '8px',
        background: 'rgba(59,130,246,0.07)',
        color: '#bfdbfe',
        fontSize: '0.78rem',
        lineHeight: 1.5,
        textAlign: 'left',
      }}>
        <strong>Privacy notice:</strong> Your Steam profile and library data are used
        only to render your current session. This webpage does not store your Steam
        profile, Steam ID, game library, playtime, or login data in browser storage.{' '}
        <a href="/legal" style={{ color: '#93c5fd', textDecoration: 'underline' }}>
          Read the privacy policy
        </a>.
      </div>
    </div>
  );
}

export default SteamLogin;
