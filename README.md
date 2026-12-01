# gm.clonex.wtf — CloneX Universal Login

The GM universal account for the CloneX ecosystem: wallet sign-in (shared
`clonex_session` cookie across `*.clonex.wtf`), profile, My Collection and the
desktop / app sign-in hand-offs.

## Layout

| Path | Served at | What it is |
| --- | --- | --- |
| `src/` | `gm.clonex.wtf/` | Vite + React SPA: dashboard `/`, `/profile`, `/collections`, `/desktop-auth` |
| `src/embed/` | — | Universal-login embed (provider, LoginModal, SignInButton). Source of truth for the copy in clonex.wtf `lib/universal-login-embed`. |
| `public/desktop-sign/` | `gm.clonex.wtf/desktop-sign/` | Static desktop signing page (copied into `dist/` by Vite) |
| `ue5-auth-page/` | `gm.clonex.wtf/ue5` | Standalone Phoenix (UE5) connect-wallet page, served by nginx from its own folder |

App sign-in: `/desktop-auth` reads the session JWT from
`api.clonex.wtf/v1/session/desktop-token` and hands it to EmberOS via
`emberos://auth/callback?token=…&state=…`. OAuth apps are sent to
`gm.clonex.wtf/login?oauth_redirect=…` by `api.clonex.wtf/oauth/authorize`.

## Build

```bash
cp .env.example .env.production   # fill VITE_WALLETCONNECT_PROJECT_ID
npm ci
npm run build                     # -> dist/
```

## Provenance

This tree is the production source recovered from the VPS on 2026-12-01
(`~/cloneos-deploy/login-frontend-build`, built 2026-06-07) plus the
2026-06-11 Character Profile editor, which was deployed without its source
being kept and was rebuilt from the shipped bundle
(`src/components/CharacterProfileEditor.tsx`). A build of this tree with the
production WalletConnect project id matches the live bundle chunk for chunk.
Deployment notes, server configs and env files are intentionally not committed.
