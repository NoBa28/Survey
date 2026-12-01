# Survey – a small self-hosted survey platform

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
- Behind a reverse proxy, the client IP header is used only if `PROXY_IP_HEADER` is set. With
  `PROXY_SECRET` it is accepted only from requests carrying that secret; without it, only the proxy may be
  able to reach the app (see [Client IP and `PROXY_SECRET`](#running-behind-a-reverse-proxy-docker-compose--swag)).
- CSRF protection, a Content Security Policy with nonces, no framing by other sites (clickjacking),
  rate limiting, a honeypot against spam bots, and protection against formula injection in the CSV.
- Environment variables are checked at startup: without a valid secret or `OWNER_EMAIL` the app does not start.
- Behind a TLS proxy the app only sees HTTP, but because `ORIGIN=https://…` it still sets cookies as
  `Secure` (with the `__Secure-` prefix), and CSRF checks run against the same address.
- Sign-in and registration through the forms have their own rate limit per client IP (10 sign-in attempts
  per 15 minutes, 5 registration attempts per hour), because Better Auth's limiter only covers `/api/auth/*`.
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
| `PROXY_SECRET`          | optional     | Secret the proxy sends as `X-Proxy-Secret`, ≥ 32 chars; unset with SWAG |

## Running behind a reverse proxy (Docker Compose + SWAG)

Templates are in `deploy/`. They contain placeholders only. Every host-specific value (domain, paths,
network name, secrets, email) belongs in files **on the server, outside of git**.

| File                                       | Purpose                                                               |
| ------------------------------------------ | --------------------------------------------------------------------- |
| `deploy/compose.yaml`                      | Compose project: no host port, own network, hardened container        |
| `deploy/env.example` → `.env`              | Source path, data path, domain, network name (no secrets)             |
| `deploy/survey.env.example` → `survey.env` | `BETTER_AUTH_SECRET` and `OWNER_EMAIL` only – `chmod 600`, not in git |

`ORIGIN` (`https://` + domain) and `DATABASE_URL` (`/data/survey.db`) are set by `compose.yaml`, not by
the env file. The package, the image (`localhost/umfragen`) and the container keep the technical name
`umfragen`; the virtual host below addresses the container by that name. `survey.example.com` is a
placeholder throughout: the real domain goes only into `.env` (`SURVEY_DOMAIN`) and the virtual host on
the server.

**Principles**

- **No host port.** Published Docker ports bypass the host firewall. The container has only `expose`,
  no `ports`.
- **Its own network.** The container joins exactly one external Docker network, and that network contains
  only this app and SWAG – not a shared proxy network and not a general-purpose network. Its name is a
  placeholder (`SURVEY_NETWORK` in `.env`); choose your own.
- **Never put secrets in git**, nor in any configuration that ends up in git or in the Nix store. The
  secrets live only in `survey.env` (`chmod 600`). The SWAG virtual host contains no secret at all.
- **Set `OWNER_EMAIL` before the virtual host accepts requests** – otherwise someone else could create
  the single account. The app does not start without it.
- **Hardened container:** read-only file system (writable only `/data` and a `tmpfs` on `/tmp`), no
  capabilities (`cap_drop: ALL`), `no-new-privileges`, runs as the user `node` (UID/GID 1000).
- **No automatic image updates.** The image is built locally from this repository's `Dockerfile`
  (`localhost/umfragen`, `pull_policy: never`), so a general `docker compose pull` job cannot replace it,
  and nothing is pulled from a registry.

**Client IP and `PROXY_SECRET`**

SWAG's `proxy.conf` already sends the client IP as `X-Real-IP`, so `compose.yaml` sets
`PROXY_IP_HEADER=X-Real-IP` (needed for per-client rate limits). **`PROXY_SECRET` is left out** in this
setup: SWAG does not send an `X-Proxy-Secret` header, and with a secret set the app would ignore
`X-Real-IP` and treat every visitor as the SWAG container.

Trusting `X-Real-IP` without a secret is only sensible because **no container other than SWAG can reach
the app** – no host port, and a network shared with SWAG alone. Any other container in that network could
send a fake `X-Real-IP` and get around the rate limits. If you ever attach another container to the
network, this assumption no longer holds. At startup the app logs a `[security]` warning that
`PROXY_IP_HEADER` is set without `PROXY_SECRET`; in this setup that is expected.

_Optional hardening_ – makes the app independent of the network layout. Generate a secret
(`openssl rand -base64 32`), set it as `PROXY_SECRET=…` in `survey.env`, and add one line to the
`location /` block of the SWAG virtual host below, after the `include` lines:

```nginx
proxy_set_header X-Proxy-Secret "<the same secret>";
```

`proxy.conf` does not set this header, so it is not sent twice. Set both at the same time and reload SWAG
(`docker exec swag nginx -s reload`): with the secret in the app but not yet in SWAG, every visitor shares
the rate limits of the SWAG container. The virtual host file then contains a secret – keep it readable by
root only. Afterwards the `[security]` warning at startup is gone.

**SWAG virtual host**

A plain TLS proxy to port 3000 of the container. Put it into SWAG's existing `proxy-confs` directory as
`survey.subdomain.conf` and replace `server_name` with your domain. It needs no extra file, include or
mount in the SWAG container:

```nginx
server {
    listen 443 ssl;
    listen [::]:443 ssl;

    server_name survey.example.com;

    include /config/nginx/ssl.conf;

    # Surveys are text; the app itself accepts at most 1 MB.
    client_max_body_size 1m;

    location / {
        # proxy.conf already sets Host, X-Real-IP and X-Forwarded-* – set no further proxy headers here,
        # or nginx sends them twice.
        include /config/nginx/proxy.conf;
        include /config/nginx/resolver.conf;
        set $upstream_app umfragen;
        set $upstream_port 3000;
        set $upstream_proto http;
        proxy_pass $upstream_proto://$upstream_app:$upstream_port;
    }
}
```

Because the upstream is a variable, nginx resolves `umfragen` only per request: if the container is not
running, this site answers `502`, and nginx and the other sites keep working.

**First installation**

1. Create a directory for the Compose project and copy `deploy/compose.yaml` into it. Next to it, fill in
   `env.example` as `.env` and `survey.env.example` as `survey.env`:
   ```bash
   openssl rand -base64 32   # → BETTER_AUTH_SECRET
   chmod 600 survey.env
   ```
2. Create the data directory for the container user (SQLite needs write access to the **directory**, not
   just the file): `install -d -m 700 -o 1000 -g 1000 <SURVEY_DATA_DIR>`
3. Create the dedicated network once (`docker network create <SURVEY_NETWORK>`) and attach SWAG to it in
   SWAG's own configuration. Attach nothing else to it.
4. Build the image and start the container: `docker compose build && docker compose up -d`.
   Continue only once it runs and is healthy (`docker ps`).
5. Add the virtual host above, add the subdomain to the TLS certificate, then run **`nginx -t`** in the
   SWAG container and reload only after it passes.
6. Open the site and create the account with the `OWNER_EMAIL` address.

At boot, the Compose project must start **after** the network exists (it is `external`).

**Update**

```bash
git -C <SURVEY_SRC> pull
docker compose build && docker compose up -d   # migrations run automatically at startup
```

**Backup**

Never copy the SQLite file with `cp` while the app is running. Use this on the host instead:

```bash
sqlite3 <SURVEY_DATA_DIR>/survey.db ".backup '/path/to/backup/survey-$(date +%F).db'"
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
deploy/               Docker Compose templates (placeholders only)
```
