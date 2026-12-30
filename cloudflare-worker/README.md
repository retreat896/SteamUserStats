# Steam Profile Metrics Worker

## D1 and live Steam metadata

The Cloudflare deployment no longer imports Kaggle analytics data. Personal
profile data comes from the Steam Web API, while genres and current prices come
from the Steam Store API. Store metadata requests accept at most 10 app IDs and
are cached for six hours.

- Initialize the local D1 schema: `npm run seed`
- Initialize the remote D1 schema and remove legacy analytics tables: `npm run seed:remote`

The only D1 table used by the application is `market_item_prices`, which
caches Steam Community Market item prices.

## React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
