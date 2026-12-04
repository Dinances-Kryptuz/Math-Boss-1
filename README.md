# Math Boss — School Edition

Cooperative classroom math game that runs entirely inside a school Google account: a Google Sheet (the database) plus a bound Apps Script web app. No Firebase, no servers, no paid APIs, no Git/Node needed to deploy.

- **Deploy it:** [`docs/SETUP_GUIDE.md`](docs/SETUP_GUIDE.md) (browser only).
- **Know the limits:** [`docs/LIMITATIONS.md`](docs/LIMITATIONS.md).
- **Game design:** [`docs/GAME_DESIGN.md`](docs/GAME_DESIGN.md).
- **Try it at home:** open `deploy/Math-Boss-preview.html` in any browser (fake students, fake server, nothing saved).

## Deployment files (generated)

`deploy/apps-script/Code.gs`, `Index.html`, `appsscript.json`. Rebuild with `npm run build:apps-script`.

## Develop

```bash
npm install
npm test               # game rules, server router, Sheets store (mocked), generated Code.gs in a VM
npm run typecheck
npm run build:apps-script
```

## Layout

- `src/game/` — pure rules engine (unchanged gameplay and balance).
- `apps-script/src/core/` — trusted game service over an abstract document store.
- `apps-script/src/sheets/` — Sheets-backed store (locks, requestId replay, cache as optimization only).
- `apps-script/src/app.ts` — server router; identity comes only from the Google session.
- `apps-script/src/setup.ts` — idempotent setup + self-test.
- `src/school/` — `google.script.run` client, polling, preview server.
