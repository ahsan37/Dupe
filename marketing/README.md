# Marketing site

- Framework: Next.js (app router)
- Build: `npm run build`
- Dev: `npm run dev`

## Deployment

- Root domain (askdupe.com) is served by this project on Vercel.
- The application SPA (React/Vite) is bundled into `public/app` during `prebuild`.
- All non-root routes are rewritten to `/app/index.html` by `middleware.ts`.
- To run locally:
  - In one terminal: `npm run dev` (in `marketing/`).
  - The SPA is not auto-built in dev; run `npm --prefix ../client/src/renderer run dev` separately if needed.
  - For production parity: `npm run build && npm run start`.

### Build steps (Vercel)

1. Install deps
2. Run `npm run build` in `marketing/` (this triggers `prebuild` which builds the SPA with `VITE_BASE_PATH=/app/` and copies its `dist` to `public/app`).
3. Next serves `/` via `app/page.tsx` and any other path via the SPA.

