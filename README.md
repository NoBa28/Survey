# Umfragen – a small self-hosted survey platform

Create surveys, share them by link, and analyse the answers. Built with **SvelteKit 3, Svelte 5 and
TypeScript**. The user interface is in German.

| Area       | Technology                                                                        |
| ---------- | --------------------------------------------------------------------------------- |
| Framework  | SvelteKit 3 (Svelte 5, runes) with `adapter-node`                                 |
| Language   | TypeScript (strict)                                                               |
| Database   | SQLite via **Drizzle ORM** (`better-sqlite3`), versioned migrations in `drizzle/` |
| Sign-in    | **Better Auth** (email + password, scrypt hashes, sessions, rate limiting)        |
| Validation | **Zod** – one schema checks both the editor data and the submitted answers        |
| Tests      | **Vitest** (logic) and **Playwright** (end-to-end in a real browser)              |
| Quality    | ESLint (type-aware), Prettier, `svelte-check`                                     |

## Features

1. **A single account** – only the address in `OWNER_EMAIL` can register, and only once. After that,
   registration is closed (also through the API).
2. **Create and edit surveys** – question types: short answer, long text, single and multiple choice,
   dropdown, star rating, scale, ranking, matrix/Likert, number, email, date, info text and page break.
   Required questions, an «other» option, autosave and a preview.
3. **Publish and share by link** – anyone with the link can answer **without an account**. A closed
   survey accepts no more answers.
4. **See and analyse the answers** – for the account owner only: a chart per question (including the
   average, and the NPS for 0–10 scales), individual answers, and a CSV export (Excel-ready).
5. **Automatic deletion** – surveys are deleted, with all their answers, 30 days after they were created
   (configurable). Each survey shows its deletion date. Expired sessions are deleted as well.
6. **Duplicate protection** – after submitting, the respondent's browser remembers that they took part,
   so a reload does not lead to a second answer by accident. This uses `localStorage` only: no cookie,
   nothing is sent to the server, and the page says so next to the submit button (as Swiss
   telecommunications law, FMG Art. 45c, requires). A private window or another browser can still answer
   again; this guards against accidents, not against deliberate manipulation.

**Data minimisation**

- Sessions store neither the IP address nor the browser; an answer stores only its content and time.
- No trackers and no third-party content.

**Security**

- Every answer is checked on the server with the same logic as in the browser; unknown fields are dropped.
- Only the one account can edit surveys and see answers (checked on every route and API endpoint).
- Behind the reverse proxy, the client IP is accepted only if the request carries a shared secret
  (`PROXY_SECRET`), so other containers cannot fake an IP to get around the rate limits.
- CSRF protection, a Content Security Policy with nonces, no framing by other sites (clickjacking),
  rate limiting, a honeypot against spam bots, and protection against formula injection in the CSV.
- Environment variables are checked at startup: without a valid secret or `OWNER_EMAIL` the app does not start.
- Behind a TLS proxy the app only sees HTTP, but because `ORIGIN=https://…` it still sets cookies as
  `Secure` (with the `__Secure-` prefix), and CSRF checks run against the same address.
- Fail2Ban-friendly: a wrong password in the login form returns `400`, not `401`. If the session expires
  while the editor is open, autosave stops after the first `401` instead of being rejected on every change.

## Development

```bash
cp .env.example .env          # set BETTER_AUTH_SECRET (openssl rand -base64 32) and OWNER_EMAIL
npm install
npm run dev                   # http://localhost:5173
```

Migrations run automatically at startup. After changing `src/lib/server/db/schema.ts`, run
`npm run db:generate -- --name <description>`.

```bash
npm run check                 # TypeScript / Svelte
npm run lint                  # Prettier + ESLint
npm run test:unit -- --run    # Vitest
npm run test:e2e              # Playwright (once: npx playwright install chromium)
```

npm only runs install scripts that are listed under `allowScripts` in `package.json`. `better-sqlite3`
needs its script to build the native module. After updating it, approve the new version with
`npm install-scripts approve better-sqlite3`.

## Configuration

| Variable                | Required     | Meaning                                                                 |
| ----------------------- | ------------ | ----------------------------------------------------------------------- |
| `ORIGIN`                | yes          | Public address, e.g. `https://survey.example.com` (sign-in and CSRF)    |
| `BETTER_AUTH_SECRET`    | yes          | At least 32 random characters (`openssl rand -base64 32`)               |
| `OWNER_EMAIL`           | yes          | The only address that can create the single account                     |
| `DATABASE_URL`          | no           | SQLite file, default `data/survey.db`                                   |
| `SURVEY_RETENTION_DAYS` | no           | Days until a survey is deleted automatically, default `30`              |
| `PORT` / `HOST`         | no           | Default `3000` / `0.0.0.0`                                              |
| `PROXY_IP_HEADER`       | behind proxy | Header that carries the real client IP, e.g. `X-Real-IP` (SWAG)         |
| `PROXY_SECRET`          | behind proxy | Secret shared with the proxy (`X-Proxy-Secret`), at least 32 characters |

## Running behind a reverse proxy (Docker Compose, e.g. SWAG)

Templates are in `deploy/`. They contain placeholders only. Every host-specific value (domain, paths,
network name, secrets, email) belongs in files **on the server, outside of git**.

| File                                             | Purpose                                                           |
| ------------------------------------------------ | ----------------------------------------------------------------- |
| `deploy/compose.yaml`                            | Compose project: no host port, hardened container                 |
| `deploy/env.example` → `.env`                    | Paths, network name, domain (no secrets)                          |
| `deploy/umfragen.env.example` → `umfragen.env`   | `BETTER_AUTH_SECRET`, `PROXY_SECRET`, `OWNER_EMAIL` – `chmod 600` |
| `deploy/swag/survey.subdomain.conf.example`      | Virtual host; loads the secret with `include`                     |
| `deploy/swag/umfragen-proxy-secret.conf.example` | `proxy_set_header X-Proxy-Secret …` – lives outside of git        |

**Principles**

- **No host port.** Published Docker ports bypass the host firewall. The container only joins the
  proxy's Docker network (`expose`, not `ports`).
- **Never put secrets in git**, nor in any configuration that ends up in git or in the Nix store. Even the
  virtual host does not contain the proxy secret; it loads it from a separate file.
- **Set `OWNER_EMAIL` before the virtual host accepts requests** – otherwise someone else could create
  the single account. The app does not start without it.
- **Hardened container:** read-only file system, no capabilities, `no-new-privileges`, runs as the user
  `node` (UID 1000).
- **No automatic image updates.** The image is built locally (`localhost/umfragen`, `pull_policy: never`),
  so a general `docker compose pull` job cannot replace it.

**First installation**

1. Create a directory for the Compose project and copy `deploy/compose.yaml` into it. Next to it, fill in
   `env.example` as `.env` and `umfragen.env.example` as `umfragen.env`:
   ```bash
   openssl rand -base64 32   # → BETTER_AUTH_SECRET
   openssl rand -hex 32      # → PROXY_SECRET
   chmod 600 umfragen.env
   ```
2. Create the data directory for the container user (SQLite needs write access to the **directory**, not
   just the file): `install -d -m 700 -o 1000 -g 1000 <UMFRAGEN_DATA_DIR>`
3. Create the secret include for the proxy outside of git (template
   `umfragen-proxy-secret.conf.example`, value = `PROXY_SECRET`, `chmod 600`) and mount it **first**,
   read-only, as `/config/nginx/umfragen-proxy-secret.conf` in the proxy container.
4. Build the image and start the container: `docker compose build && docker compose up -d`.
   Continue only once it runs and is healthy (`docker ps`).
5. Create the virtual host from `survey.subdomain.conf.example` (adjust `server_name`), add the
   subdomain to the TLS certificate, then run **`nginx -t`** in the proxy container and reload only after
   it passes. If the include file is missing, nginx does not start – and all other sites go down with it.
6. Open the site and create the account with the `OWNER_EMAIL` address.

At boot, the Compose project must start **after** the proxy network exists (it is `external`).

**Update**

```bash
git -C <UMFRAGEN_SRC> pull
docker compose build && docker compose up -d   # migrations run automatically at startup
```

**Backup**

Never copy the SQLite file with `cp` while the app is running. Use this on the host instead:

```bash
sqlite3 <UMFRAGEN_DATA_DIR>/survey.db ".backup '/path/to/backup/survey-$(date +%F).db'"
```

**Monitoring:** the container has a health check (`docker ps` shows `healthy`). A broken survey app
should not block system updates – keep it out of boot checks and use a separate notification at most.

## Project structure

```
src/lib/survey/       Domain logic (browser + server): Zod schema, validation, statistics, CSV
src/lib/server/       Database (Drizzle), Better Auth, data access, rate limiting, client IP check
src/lib/editor/       Editor state (autosave) and editor components
src/lib/respond/      Input components of the respondent view
src/lib/results/      Charts and result cards
src/routes/(auth)/    Sign in, register
src/routes/(app)/     Overview, editor, results, exports (signed-in only)
src/routes/s/[id]/    Public survey page
src/routes/api/       JSON API (autosave, submitting answers)
drizzle/              Database migrations
e2e/                  Playwright tests
deploy/               Templates for Docker Compose and the reverse proxy (placeholders only)
```
