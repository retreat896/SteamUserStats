import { Link } from 'react-router-dom';
import QRCodeObj from 'react-qr-code';
import './LandingPage.css';

const QRCodeComponent = QRCodeObj.default || QRCodeObj;

function LandingPage() {
  return (
    <div className="landing-page">
      <div className="landing-container">

        <header className="landing-header">
          <div className="landing-logo">
            <div className="landing-logo-icon">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 2L2 7L12 12L22 7L12 2Z" fill="white" />
                <path d="M2 17L12 22L22 17" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M2 12L12 17L22 12" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            SteamScope
          </div>
          <Link to="/login" className="landing-nav-btn">Sign In</Link>
        </header>

        <section className="hero">
          <h1>Discover your Steam library<br /><span>like never before.</span></h1>
          <p>
            Explore your gaming habits and compare public Steam playtime.
          </p>
          <div className="hero-buttons">
            <Link to="/login" className="btn-solid">View Stats</Link>
            <a href="#features" className="btn-outline">View Features</a>
          </div>
        </section>

        <section id="features" className="features">
          <div className="features-header">
            <h2>See how much time you have <span style={{ textDecoration: "line-through", textDecorationColor: "white", textDecorationThickness: "3px" }}>wasted</span> invested</h2>
          </div>
          <div className="features-grid">
            <div className="feature-card">
              <div className="feature-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 20V10" />
                  <path d="M18 20V4" />
                  <path d="M6 20v-4" />
                </svg>
              </div>
              <h3>Recent Activity</h3>
              <p>Compare recent playtime with lifetime playtime to see which games are part of your current rotation.</p>
            </div>
            <div className="feature-card">
              <div className="feature-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="16" y1="13" x2="8" y2="13" />
                  <line x1="16" y1="17" x2="8" y2="17" />
                  <polyline points="10 9 9 9 8 9" />
                </svg>
              </div>
              <h3>Profile Comparison</h3>
              <p>Compare owned games, lifetime playtime, and recent activity between public profiles.</p>
            </div>
            <div className="feature-card">
              <div className="feature-icon">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                </svg>
              </div>
              <h3>Steam-Native Data</h3>
              <p>Personal stats are requested from Steam instead of a historical third-party analytics dataset.</p>
            </div>
          </div>
        </section>

        <section className="bottom-cta">
          <h2>Ready to analyze your library?</h2>
          <Link to="/login" className="btn-solid" style={{ position: 'relative', zIndex: 1 }}>View My Stats</Link>
        </section>

        {/* Floating QR Code */}
        <div style={{
          position: 'fixed',
          bottom: '2rem',
          right: '2rem',
          zIndex: 50,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          background: 'rgba(15, 23, 42, 0.8)',
          backdropFilter: 'blur(10px)',
          padding: '1rem',
          borderRadius: '12px',
          border: '1px solid rgba(255,255,255,0.1)',
          boxShadow: '0 8px 32px rgba(0,0,0,0.3)'
        }}>
          <p style={{ color: '#94a3b8', fontSize: '0.75rem', marginBottom: '0.5rem', marginTop: 0, fontWeight: 600 }}>Share Page</p>
          <div style={{ background: '#fff', padding: '8px', borderRadius: '8px' }}>
            <QRCodeComponent value={typeof window !== 'undefined' ? window.location.href : 'https://steamscope.com'} size={80} />
          </div>
        </div>

      </div>
    </div>
  );
}

export default LandingPage;
