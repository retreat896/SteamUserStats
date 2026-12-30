function LegalAndCompliance() {
  return (
    <div className="glass-panel" style={{ textAlign: 'left', maxWidth: '800px', margin: '0 auto' }}>
      <h2>Privacy Policy</h2>
      <p>This application retrieves Steam profile and game-library data only when you sign in through Steam or explicitly provide a public Steam profile.</p>
      <p><strong>The webpage does not persist your personal Steam data.</strong> Your Steam ID, profile details, game library, and playtime are kept in memory only for the current page session and are not written to cookies, local storage, or session storage.</p>
      <p>The application may temporarily retrieve publicly available Steam profile, library, inventory, and Community Market data to display requested statistics. Steam or Valve may independently process requests according to their own privacy policies.</p>
      <p>We do not intercept, view, or store your Steam account password. Authentication is officially handled by Valve's Steam servers.</p>

      <h2>Disclaimers (AS-IS Warranty & Liability)</h2>
      <p><strong>NO WARRANTY.</strong> WE PROVIDE THIS APPLICATION, THE STEAM WEB API, STEAM DATA, AND VALVE BRAND & LINKS "AS IS," "WITH ALL FAULTS" AND "AS AVAILABLE," AND THE ENTIRE RISK AS TO SATISFACTORY QUALITY, PERFORMANCE, ACCURACY, AND EFFORT IS WITH YOU. ALL WARRANTIES OR CONDITIONS, EXPRESS, STATUTORY AND IMPLIED ARE EXPRESSLY DISCLAIMED.</p>
      <p><strong>LIABILITY LIMITATION.</strong> IN NO EVENT WILL WE BE LIABLE FOR ANY DAMAGES, INCLUDING WITHOUT LIMITATION ANY INDIRECT, CONSEQUENTIAL, SPECIAL, INCIDENTAL, OR PUNITIVE DAMAGES ARISING OUT OF YOUR USE OF THIS APPLICATION OR STEAM DATA. YOUR SOLE AND EXCLUSIVE REMEDY IS TO DISCONTINUE USING THE APPLICATION.</p>

      <p style={{ marginTop: '2rem', fontSize: '0.9rem', color: '#94a3b8' }}>
        This application uses the Steam Web API. Not endorsed or affiliated with Valve or Steam.
      </p>
    </div>
  );
}

export default LegalAndCompliance;
