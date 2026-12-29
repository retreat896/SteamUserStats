# Steam Profile Metrics Worker

## D1 analytics cache

Global analytics are precomputed by `analytics-cache.sql` into
`analytics_cache`. Worker requests read one cache row per endpoint instead of
scanning the Steam dataset tables.

- Local seed and cache refresh: `npm run seed`
- Remote seed and cache refresh: `npm run seed:remote`
- Refresh only the local cache: `npm run refresh-cache`
- Refresh only the remote cache: `npm run refresh-cache:remote`

Run a cache refresh after replacing or changing `game_analytics` or
`steam_games`. The worker returns `503` if a required cache entry is missing
rather than falling back to an expensive full-table scan.

## React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
