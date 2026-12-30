/**
 * Steam Profile Analytics — Cloudflare Worker backend
 * =====================================================
 * Routes:
 *   Auth:      GET  /api/auth/login
 *              GET  /api/auth/callback
 *              POST /api/auth/resolve
 *   Games:     GET  /api/games/:steamid
 *   Metadata:  POST /api/store/metadata
 *
 * Bindings required (wrangler.jsonc):
 *   env.DB            — D1 database
 *   env.STEAM_API_KEY — Worker secret  (wrangler secret put STEAM_API_KEY)
 *   env.FRONTEND_URL  — Worker var     (default: http://localhost:5173)
 */

import { Hono } from 'hono';
import { cors } from 'hono/cors';

const app = new Hono();
const steamMetadataCache = new Map();
const STEAM_METADATA_TTL_MS = 6 * 60 * 60 * 1000;
const inventoryCache = new Map();
const inventoryRequests = new Map();
const INVENTORY_FRESH_TTL_MS = 10 * 60 * 1000;
const INVENTORY_STALE_TTL_MS = 60 * 60 * 1000;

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

app.get('/api/config', (c) => {
  return Response.json({
    steam_api_enabled: !!c.env.STEAM_API_KEY,
  });
});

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
  const url = `https://api.steampowered.com/IPlayerService/GetOwnedGames/v0001/?key=${env.STEAM_API_KEY}&steamid=${steamid}&format=json&include_appinfo=1&include_played_free_games=1`;
  const res = await fetch(url);
  if (!res.ok) return jsonErr('Failed to fetch games from Steam', 500);
  return Response.json(await res.json());
});

app.post('/api/store/metadata', async (c) => {
  let body;
  try { body = await c.req.json(); }
  catch { return jsonErr('Invalid JSON body', 400); }

  const appids = body?.appids;
  if (!Array.isArray(appids) || !appids.every(appid => Number.isInteger(appid) && appid > 0)) {
    return jsonErr('appids must be an array of positive integers.', 400);
  }
  if (appids.length === 0) return Response.json({ items: [], unavailable: [] });
  if (appids.length > 10) return jsonErr('appids is limited to 10 entries per request.', 400);

  const country = /^[a-z]{2}$/i.test(body?.country || '') ? body.country.toLowerCase() : 'us';
  const uniqueAppids = [...new Set(appids)];
  const now = Date.now();
  const results = await Promise.all(uniqueAppids.map(async (appid) => {
    const cacheKey = `${country}:${appid}`;
    const cached = steamMetadataCache.get(cacheKey);
    if (cached && now - cached.timestamp < STEAM_METADATA_TTL_MS) {
      return { item: cached.data };
    }

    const url = `https://store.steampowered.com/api/appdetails?appids=${appid}&cc=${country}&l=en&filters=basic,genres,price_overview`;
    try {
      const response = await fetch(url, { cf: { cacheTtl: 21600, cacheEverything: true } });
      if (!response.ok) return { appid, error: `Steam Store returned ${response.status}` };

      const payload = await response.json();
      const entry = payload?.[appid];
      if (!entry?.success || !entry.data) {
        return { appid, error: 'Steam Store metadata is unavailable' };
      }

      const data = entry.data;
      const item = {
        appid,
        name: data.name,
        is_free: Boolean(data.is_free),
        genres: (data.genres || []).map(genre => genre.description),
        price: data.is_free
          ? 0
          : typeof data.price_overview?.final === 'number'
            ? data.price_overview.final / 100
            : null,
        currency: data.price_overview?.currency || null,
        discount_percent: data.price_overview?.discount_percent || 0,
      };
      steamMetadataCache.set(cacheKey, { data: item, timestamp: now });
      return { item };
    } catch (error) {
      console.error(`store/metadata ${appid}:`, error);
      return { appid, error: 'Steam Store request failed' };
    }
  }));

  const items = results.flatMap(result => result.item ? [result.item] : []);
  const unavailable = results.flatMap(result => result.error ? [{ appid: result.appid, error: result.error }] : []);
  if (items.length === 0) return jsonErr('Steam Store metadata is currently unavailable', 502);
  return Response.json({ items, unavailable });
});

app.get('/api/inventory/:steamid', async (c) => {
  const { steamid } = c.req.param();
  const appid = c.req.query('appid') || '753';
  const contextid = c.req.query('contextid') || '6';
  if (!/^\d{17}$/.test(steamid) || !/^\d+$/.test(appid) || !/^\d+$/.test(contextid)) {
    return jsonErr('Invalid Steam inventory identifiers.', 400);
  }

  const cacheKey = `${steamid}:${appid}:${contextid}`;
  const now = Date.now();
  const memoryEntry = inventoryCache.get(cacheKey);
  if (memoryEntry && now - memoryEntry.timestamp < INVENTORY_FRESH_TTL_MS) {
    return Response.json(memoryEntry.data, { headers: { 'X-Inventory-Cache': 'memory' } });
  }

  const edgeCache = globalThis.caches?.default;
  const edgeRequest = new Request(`https://inventory-cache.steamscope.local/${cacheKey}`);
  if (edgeCache) {
    const edgeResponse = await edgeCache.match(edgeRequest);
    if (edgeResponse) {
      const data = await edgeResponse.json();
      inventoryCache.set(cacheKey, { data, timestamp: now });
      return Response.json(data, { headers: { 'X-Inventory-Cache': 'edge' } });
    }
  }

  let request = inventoryRequests.get(cacheKey);
  if (!request) {
    const url = `https://steamcommunity.com/inventory/${steamid}/${appid}/${contextid}?l=english&count=1000`;
    request = (async () => {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'SteamScope/1.0 (Steam inventory analytics)'
        }
      });
      return {
        status: response.status,
        data: response.ok ? await response.json() : null,
      };
    })();
    inventoryRequests.set(cacheKey, request);
  }

  let result;
  try {
    result = await request;
  } catch (error) {
    console.error(`inventory ${cacheKey}:`, error);
    return memoryEntry && now - memoryEntry.timestamp < INVENTORY_STALE_TTL_MS
      ? Response.json({ ...memoryEntry.data, stale: true }, { headers: { 'X-Inventory-Cache': 'memory-stale' } })
      : jsonErr('Steam inventory could not be reached. Please try again shortly.', 502);
  } finally {
    inventoryRequests.delete(cacheKey);
  }

  if (result.status === 200) {
    const data = result.data;
    inventoryCache.set(cacheKey, { data, timestamp: now });
    if (edgeCache) {
      await edgeCache.put(edgeRequest, new Response(JSON.stringify(data), {
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'max-age=600',
        }
      }));
    }
    return Response.json(data, { headers: { 'X-Inventory-Cache': 'origin' } });
  }
  if (result.status === 429) {
    if (memoryEntry && now - memoryEntry.timestamp < INVENTORY_STALE_TTL_MS) {
      return Response.json({ ...memoryEntry.data, stale: true }, { headers: { 'X-Inventory-Cache': 'memory-stale' } });
    }
    return Response.json(
      { error: 'Steam is temporarily rate limiting inventory requests. Please wait 60 seconds and retry.' },
      { status: 429, headers: { 'Retry-After': '60' } }
    );
  }
  if (result.status === 403) return jsonErr("This profile's inventory is private or inaccessible.", 403);
  return jsonErr('Failed to fetch inventory from Steam', result.status);
});

const priceCache = new Map();

app.get('/api/market/price', async (c) => {
  const appid = c.req.query('appid');
  const market_hash_name = c.req.query('market_hash_name');
  if (!appid || !market_hash_name) {
    return jsonErr('appid and market_hash_name are required', 400);
  }

  const cacheKey = `${appid}_${market_hash_name}`;
  const now = Date.now();
  
  // 1. First level: check fast in-memory cache (10 mins)
  if (priceCache.has(cacheKey)) {
    const cached = priceCache.get(cacheKey);
    if (now - cached.timestamp < 10 * 60 * 1000) {
      return Response.json(cached.data);
    }
  }

  // 2. Second level: check D1 database cache (6 hours)
  let cachedRow = null;
  try {
    cachedRow = await c.env.DB.prepare(`
      SELECT lowest_price, median_price, updated_at
      FROM market_item_prices
      WHERE appid = ? AND market_hash_name = ?
    `).bind(appid, market_hash_name).first();
  } catch (dbErr) {
    console.error('D1 read error:', dbErr);
  }

  if (cachedRow) {
    const updatedAtStr = cachedRow.updated_at;
    const updatedAtMs = Date.parse(updatedAtStr.replace(' ', 'T') + 'Z') || Date.parse(updatedAtStr);
    const ageMs = now - updatedAtMs;
    
    if (ageMs < 6 * 60 * 60 * 1000) {
      const responseData = {
        success: true,
        lowest_price: cachedRow.lowest_price,
        median_price: cachedRow.median_price
      };
      priceCache.set(cacheKey, { data: responseData, timestamp: now });
      return Response.json(responseData);
    }
  }

  // 3. Cache miss/stale: fetch from Steam API
  const url = `https://steamcommunity.com/market/priceoverview/?appid=${appid}&market_hash_name=${encodeURIComponent(market_hash_name)}&currency=1`;
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
    }
  });

  if (res.status === 200) {
    const data = await res.json();
    if (data && data.success) {
      const lowest = data.lowest_price || null;
      const median = data.median_price || null;
      
      // Save/Update D1 cache
      try {
        await c.env.DB.prepare(`
          INSERT INTO market_item_prices (appid, market_hash_name, lowest_price, median_price, updated_at)
          VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
          ON CONFLICT (appid, market_hash_name) DO UPDATE SET
            lowest_price = excluded.lowest_price,
            median_price = excluded.median_price,
            updated_at = CURRENT_TIMESTAMP
        `).bind(appid, market_hash_name, lowest, median).run();
      } catch (dbErr) {
        console.error('D1 write error:', dbErr);
      }

      priceCache.set(cacheKey, { data, timestamp: now });
      return Response.json(data);
    }
    return jsonErr('Item not found on Steam Market', 404);
  } else if (res.status === 429) {
    // Fallback to stale cache if rate limited
    if (cachedRow) {
      const fallbackData = {
        success: true,
        lowest_price: cachedRow.lowest_price,
        median_price: cachedRow.median_price,
        stale: true
      };
      priceCache.set(cacheKey, { data: fallbackData, timestamp: now });
      return Response.json(fallbackData);
    }
    return jsonErr('Steam Market API rate limit exceeded. Please try again in a minute.', 429);
  }

  // Fallback to stale cache on any other errors
  if (cachedRow) {
    const fallbackData = {
      success: true,
      lowest_price: cachedRow.lowest_price,
      median_price: cachedRow.median_price,
      stale: true
    };
    priceCache.set(cacheKey, { data: fallbackData, timestamp: now });
    return Response.json(fallbackData);
  }

  return jsonErr('Failed to fetch price from Steam Market', res.status);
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

