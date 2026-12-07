import { Link } from 'react-router-dom';

function Footer() {
  return (
    <footer>
      <p>
        <strong>Not affiliated with Valve or Steam.</strong> All trademarks are property of their respective owners in the US and other countries.
      </p>
      <nav>
        <a href="https://retreat896.com" target="_blank" rel="noopener noreferrer">retreat896.com</a>
        <a href="https://github.com/retreat896" target="_blank" rel="noopener noreferrer">GitHub</a>
        <a href="https://github.com/retreat896/DDI_Final" target="_blank" rel="noopener noreferrer">Source Code</a>
        <Link to="/legal">Privacy Policy & Disclaimers</Link>
      </nav>
      <p style={{ marginTop: '1rem', fontSize: '0.75rem', color: '#475569' }}>v1.0.0</p>
    </footer>
  );
}

export default Footer;
