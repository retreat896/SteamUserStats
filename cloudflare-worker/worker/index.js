/**
 * Steam Profile Analytics — Cloudflare Worker backend
 * =====================================================
 * Routes:
 *   Auth:      GET  /api/auth/login
 *              GET  /api/auth/callback
 *              POST /api/auth/resolve
 *   Games:     GET  /api/games/:steamid
 *
 * Bindings required (wrangler.jsonc):
 *   env.STEAM_API_KEY — Worker secret  (wrangler secret put STEAM_API_KEY)
 *   env.FRONTEND_URL  — Worker var     (default: http://localhost:5173)
 */

import { Hono } from 'hono';
import { cors } from 'hono/cors';

const app = new Hono();

// ─── CORS ───────────────────────────────────────────────────────────────────
app.use('/api/*', cors({
  origin: (origin) => origin,
  allowMethods: ['GET', 'POST', 'OPTIONS'],
  allowHeaders: ['Content-Type'],
  credentials: true,
}));

// ─── Utility ─────────────────────────────────────────────────────────────────
const jsonErr = (msg, status = 500) => Response.json({ error: msg }, { status });

// ─── Steam helpers ────────────────────────────────────────────────────────────

function openIdParams(returnTo, realm) {
  return new URLSearchParams({
    'openid.ns': 'http://specs.openid.net/auth/2.0',
    'openid.mode': 'checkid_setup',
    'openid.return_to': returnTo,
    'openid.realm': realm,
    'openid.identity': 'http://specs.openid.net/auth/2.0/identifier_select',
    'openid.claimed_id': 'http://specs.openid.net/auth/2.0/identifier_select',
  }).toString();
}

async function resolveSteamId(input, apiKey) {
  input = input.trim();

  // 1. Raw 17-digit ID
  if (/^\d{17}$/.test(input)) return input;

  // 2. /profiles/<id64> URL
  const profileMatch = input.match(/\/profiles\/(\d{17})/);
  if (profileMatch) return profileMatch[1];

  // 3. Vanity URL (/id/<name> or bare word)
  let vanity = input;
  const idMatch = input.match(/\/id\/([^/]+)/);
  if (idMatch) vanity = idMatch[1];
  vanity = vanity.replace(/\/$/, '');

  const url = `https://api.steampowered.com/ISteamUser/ResolveVanityURL/v0001/?key=${apiKey}&vanityurl=${encodeURIComponent(vanity)}`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const data = await res.json();
  return data?.response?.success === 1 ? data.response.steamid : null;
}

async function fetchProfile(steamId, apiKey) {
  const url = `https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v0002/?key=${apiKey}&steamids=${steamId}`;
  const res = await fetch(url);
  if (!res.ok) return { steamid: steamId };
  const data = await res.json();
  const p = data?.response?.players?.[0];
  if (!p) return { steamid: steamId };
  return {
    steamid: steamId,
    persona_name: p.personaname,
    profile_url: p.profileurl,
    avatar_url: p.avatarfull,
    timecreated: p.timecreated,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
//  AUTH & CONFIG
// ═══════════════════════════════════════════════════════════════════════════

app.get('/api/auth/steam', (c) => {
  const origin = new URL(c.req.url).origin;
  const params = openIdParams(`${origin}/api/auth/callback`, origin);
  return Response.redirect(`https://steamcommunity.com/openid/login?${params}`, 302);
});

// Alias — keeps parity with the Python Flask backend at localhost:5000
app.get('/api/auth/login', (c) => {
  const origin = new URL(c.req.url).origin;
  const params = openIdParams(`${origin}/api/auth/callback`, origin);
  return Response.redirect(`https://steamcommunity.com/openid/login?${params}`, 302);
});


app.get('/api/auth/callback', async (c) => {
  const env = c.env;
  const frontendUrl = env.FRONTEND_URL || new URL(c.req.url).origin;
  const params = new URL(c.req.url).searchParams;

  // Verify with Steam
  const verifyParams = new URLSearchParams(params);
  verifyParams.set('openid.mode', 'check_authentication');
  const verifyRes = await fetch('https://steamcommunity.com/openid/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: verifyParams.toString(),
  });

  if (!(await verifyRes.text()).includes('is_valid:true')) {
    return Response.redirect(`${frontendUrl}?error=authentication_failed`, 302);
  }

  const claimedId = params.get('openid.claimed_id') || '';
  const match = claimedId.match(/https:\/\/steamcommunity\.com\/openid\/id\/(\d+)/);
  if (!match) return Response.redirect(`${frontendUrl}?error=authentication_failed`, 302);

  const steamId = match[1];
  // Redirect with only the steamid — the frontend fetches profile data via /api/auth/resolve
  return Response.redirect(`${frontendUrl}/stats?steamid=${steamId}`, 302);
});

app.post('/api/auth/resolve', async (c) => {
  const env = c.env;
  let body;
  try { body = await c.req.json(); }
  catch { return jsonErr('Invalid JSON body', 400); }

  const input = (body?.input || '').trim();
  if (!input) return jsonErr('Input is required', 400);
  if (!env.STEAM_API_KEY) return jsonErr('STEAM_API_KEY not configured', 500);

  const steamId = await resolveSteamId(input, env.STEAM_API_KEY);
  if (!steamId) return jsonErr('Could not resolve that Steam profile. Make sure it is correct and public.', 404);

  const profile = await fetchProfile(steamId, env.STEAM_API_KEY);
  return Response.json({ steamid: steamId, ...profile });
});

// ═══════════════════════════════════════════════════════════════════════════
//  GAMES
// ═══════════════════════════════════════════════════════════════════════════

app.get('/api/games/:steamid', async (c) => {
  const env = c.env;
  if (!env.STEAM_API_KEY) return jsonErr('Steam API key not configured', 500);

  const { steamid } = c.req.param();
  if (!/^\d{17}$/.test(steamid)) return jsonErr('Invalid Steam ID.', 400);
  const url = `https://api.steampowered.com/IPlayerService/GetOwnedGames/v0001/?key=${env.STEAM_API_KEY}&steamid=${steamid}&format=json&include_appinfo=1&include_played_free_games=1`;
  const res = await fetch(url);
  if (!res.ok) return jsonErr('Failed to fetch games from Steam', 500);
  return Response.json(await res.json());
});

// ─── Export ───────────────────────────────────────────────────────────────────
// For routes Hono doesn't handle (i.e. non-/api/* paths like /, /stats),
// fall through to Cloudflare's static asset service so the React SPA is served.
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // Only route /api/* through Hono — everything else goes to static assets
    if (url.pathname.startsWith('/api/')) {
      return app.fetch(request, env, ctx);
    }

    // Serve static assets (React SPA) for all other routes
    return env.ASSETS.fetch(request);
  },
};

