# Raspberry Pi 5 migration checklist

Target: Raspberry Pi 5, 8 GB, 64-bit OS. The Pi is not ready yet; this file tracks what must be true before moving. Update it whenever a service, env var, port, volume, or data location changes.

Figures marked (measured) came from the laptop on 2026-09-18; (estimate) figures are untested on a Pi.

## 1. Move the state that is not in git

`git clone` gets the code only. These live elsewhere and must be moved on purpose:

| State | Where it lives now | How it moves |
|---|---|---|
| Code, including the uncommitted work | Working tree (last commit is `1a487de`) | Commit everything first, then clone on the Pi |
| Database (users, permissions, all modules) | Docker volume `pi-dashboard_postgres_data` (8.5 MB, measured) | On the Pi, let Prisma create the schema (`prisma migrate deploy`, now verified on an empty database), then load the **data only** from a laptop `pg_dump --data-only` that excludes `_prisma_migrations`. See the checksum note below. |
| Uploaded files | `storage/` (1.2 MB, measured) | Copy the folder |
| Vault (passwords) | Docker volume `vaultwarden_data` | Copy the volume, or export/import from Vaultwarden. Never through git. |
| Secrets | `.env` (gitignored) | Recreate on the Pi with new values; don't copy the laptop's |
| Banking encryption key | `FIELD_ENCRYPTION_KEY` in `.env` | **Copy this one value across; do not generate a new one.** It encrypts the locked Banking fields (account, routing, loan numbers) in Postgres, so a new key makes the migrated values unreadable. Back it up somewhere safe, separate from the database backup (see ADR 0004). |
| Banking documents | `storage/<userId>/banking/` (inside the uploaded-files folder) | Copied with `storage/`; the database rows in `financial_documents` point at these paths |
| Health documents | `storage/<userId>/fitness/` (inside the uploaded-files folder) | Copied with `storage/`; the database rows in `health_documents` point at these paths |

**Migration checksum caveat (found 2026-09-18).** Git stores the migration files with LF line endings, but the laptop's Windows working folder has CRLF, and the laptop database recorded checksums from the CRLF files. For 3 of the 5 migrations (`add_tasks`, `add_profile_settings`, `extend_calendar_events`; the newest, `remove_chatbot`, was written with LF and matches) that stored checksum does not match the LF file a Pi clone gets (verified by hashing both). Restoring a full laptop dump onto the Pi would carry those checksums, and Prisma can then report the migrations as modified after being applied. Avoid it by letting the Pi apply the migrations itself and restoring data only, as in the table above. Longer term, convert the laptop working files to LF (the `.gitattributes` rule does this on a fresh checkout) so both sides agree.

## 2. Known gaps before the Pi (not fixed yet, on purpose)

- **Production build.** The app runs `next dev` today (1.86 GB measured). The Pi needs a production build baked into the image, not `npm run build` on every start.
- **Dockerfile hygiene (do this in the same change).** `app/Dockerfile` copies only `package.json` and runs `npm install`, so it ignores `package-lock.json` and the Pi could install different package versions than the laptop. Use `COPY package.json package-lock.json` and `npm ci`, and run `npm cache clean --force` in the same layer: the current image carries about 578 MB of npm cache (measured) that can only be removed by rebuilding.
- **Exposed ports (partly done).** Postgres is now bound to `127.0.0.1` only. The app (3000), Vaultwarden (8080) and ntfy (8081) are still published to the whole network; on a home network bind or unpublish them, since Caddy is the intended entry point.
- **Default passwords.** The seeded `changeme-*` logins still work. Change both. The Postgres and `NEXTAUTH_SECRET` defaults in `.env.example` are placeholders too.
- **Vaultwarden.** `SIGNUPS_ALLOWED` is `"true"`, and `DOMAIN` and the Caddy `localhost:8443` block assume `localhost`. Both need the Pi's real hostname.
- **Resource limits and log rotation** are not set. A memory limit per container protects the Pi from one service starving the rest.
- **Page permission checks:** pages aren't gated, only APIs (see the module audit).
- **Caddy front door redirects to the Vault (found 2026-09-18, present since the last commit).** `http://localhost/` answers 308 to `https://localhost:8443/`, the Vaultwarden login, not the dashboard, because Caddy's automatic HTTP-to-HTTPS redirect for the `localhost:8443` block captures requests for `localhost` on port 80. Today the dashboard works directly at port 3000. Likely fix when the Caddyfile is reworked for the Pi: add `auto_https disable_redirects` in a global block, or give the app its own named site. Reaching the Pi by IP address should not hit this rule, but it is untested.
- **Vault link (intentional, to be set later).** The Vault page links to `https://localhost:8443`. The user plans to have the Vault open on another machine (where secrets and passwords are fetched) and will set that address later. Left as is on purpose. Open question: if the vault lives on another machine, the Pi may not need the Vaultwarden container or the Caddy `8443` block at all; decide when the address is chosen.

## 2b. Outbound network the app needs

The Trips module calls out, so the Pi needs internet access for it (nothing else does):

- Server side: `nominatim.openstreetmap.org` (HTTPS), once per trip save, to find coordinates. Set `NOMINATIM_USER_AGENT` in `.env` with your own contact. If it is unreachable, trips still save, just without a map pin.
- In the browser: `tile.openstreetmap.org` for map tiles (the viewer's device, not the Pi).

## 3. Pi hardware and OS

- 64-bit Raspberry Pi OS, official 27 W power supply, active cooler (good practice for sustained load).
- NVMe or SSD for Docker and Postgres, not a microSD card.
- Plan about 4 GB of Docker disk plus the OS (measured on the laptop after cleanup: images 2.8 GB, volumes 0.9 GB). The Pi's production image will differ.

## 4. Memory budget (Pi, 8 GB)

| Part | Amount |
|---|---|
| OS and Docker | ~0.7 GB (estimate) |
| Dashboard stack, production mode | ~1 GB (estimate; 2.0 GB measured in dev mode) |
| Typical peak | ~1.7 GB (estimate) |


## 4b. Shared Pi: other projects will run alongside this one

This is the first of several projects on the same Pi, so it must stay lean and must not collide with the others.

- **Footprint.** Dev mode uses about 1.9 GB (measured); production should be about 1 GB (estimate). Production mode is mandatory on the Pi, and a per-container memory limit is worth adding when the Pi is ready.
- **Host ports.** All published ports are set from `.env` with the defaults unchanged: `APP_HOST_PORT` 3000, `POSTGRES_HOST_PORT` 5432 (loopback only), `VAULTWARDEN_HOST_PORT` 8080, `NTFY_HOST_PORT` 8081, `HTTP_PORT` 80, `HTTPS_PORT` 443. The Vault port 8443 is fixed. Keep one table of ports for every project on the Pi. If you change `APP_HOST_PORT`, change `NEXTAUTH_URL` too.
- **80 and 443 can only belong to one project.** When a second web project arrives, decide which one owns them (or use one shared reverse proxy) and move the others to different `HTTP_PORT` / `HTTPS_PORT` values.
- **Names.** Containers are prefixed `dashboard-` and volumes `pi-dashboard_`, so they won't clash with other Compose projects.
- **Line endings.** `.gitattributes` keeps LF in the repo, so a Pi checkout behaves the same as Windows.

## 4c. Name and remote access: Tailscale (decided 2026-09-18, not yet set up)

Decision: reach the dashboard privately through Tailscale, not through a public domain. No domain is bought, no router ports are opened, and the dashboard is not on the public internet. Alternatives that were considered and not chosen: free dynamic DNS (DuckDNS, No-IP), free shared subdomains, and an own domain with Cloudflare Tunnel (see `docs/free-resources.md`). Reason: the dashboard holds personal data and the Vault link, and it still has default passwords and no login rate limit.

Plan for when the Pi is ready (none of this has been tried; verify each step against Tailscale's current docs):
1. Install Tailscale on the Pi, on the host and not in Docker, and on the laptop and phone. Free personal plan: 100 devices, 3 users (per free-for-dev).
2. In the Tailscale admin console, turn on MagicDNS and HTTPS certificates. The Pi then gets a stable name like `<pi-name>.<tailnet>.ts.net`.
3. Point Caddy at that name in `docker/Caddyfile` (the file's own comment anticipates this) and set `NEXTAUTH_URL` in `.env` to the same `https://` address. Caddy is expected to obtain the Tailscale certificate for `*.ts.net` names itself.
4. Set the Vault address to the Tailscale name too (or to the other machine that will hold the vault).
5. Both logins are yours (Administrator and Admin_Backup), so one tailnet user is enough; add devices, not users.
6. Stop publishing the app, Vaultwarden and ntfy ports to the whole network: with Tailscale, only Caddy needs to be reachable.

What this does not fix: the default `changeme-*` passwords and the missing login rate limit still need fixing, because anyone on your tailnet can reach the login page.

## 5. Verified for the Pi (checked 2026-09-18)

- **Images:** postgres:16-alpine, caddy:2-alpine, vaultwarden/server, binwiederhier/ntfy and node:20-alpine all publish `linux/arm64` (`docker manifest inspect`).
- **Native binaries exist for ARM64:** Next 15.5.25's compiler `@next/swc-linux-arm64-musl` is in the npm registry, and Prisma 5.22's query engine for `linux-musl-arm64-openssl-3.0.x` (and the glibc one) returns 200 on Prisma's servers. No npm package needs compiling from source.
- **Case sensitivity:** all 71 local imports match the real file names exactly, so nothing relies on Windows ignoring upper/lower case (Linux does not).
- **No Windows-only files** are tracked, and nothing in the compose file or Dockerfile pins an architecture or uses a Windows path. The laptop's `node_modules` holds Windows binaries and never moves (it is gitignored).
- **Fresh database path (verified 2026-09-18, after two fixes).** An empty database now builds from the committed migrations with `prisma migrate deploy`, and the result has exactly the same schema as the laptop's (`prisma migrate diff`: no difference). `prisma db seed` then creates the two admin accounts (Administrator and Admin_Backup), and is safe to run again. Two bugs were fixed to get here: the `add_tasks` migration was dated before the `init` baseline it alters, so it ran too early on an empty database (renamed to `20260918000100_add_tasks`; the laptop database's history row was renamed to match), and the seed command crashed under ts-node with `Unknown file extension .ts` (fixed in `app/package.json` by forcing CommonJS).
- **Production build (verified 2026-09-18).** `next build` succeeds (26 s in the container) and all module pages are server-rendered on demand. The Pi's production Dockerfile still has to be written.
- **CI.** `.github/workflows/ci.yml` runs these same steps on every push to `main` or `feat/sarvam-maya-core` and on pull requests: type-check, Prisma validate, no tracked secrets, compose config, fresh migrate and seed, production build, a smoke test of every page and API as both admin accounts, and an ARM64 check of every image.
- **Not verifiable without the Pi:** the first `prisma generate` and `next build` on the Pi itself, real memory in production mode, and real speed. Treat the first boot as the final test.

## 5a. Run in production mode

Set `APP_MODE=production` in the Pi's `.env`. Measured on the laptop (2026-09-29): warm page loads went from ~0.8 s (dev server) to ~0.06 s, API calls from ~0.6 s to ~0.03 s, and each page from ~15 MB of JavaScript to ~250 KB. The container builds once on each start (about a minute on the laptop; expect several on the Pi) and then uses ~120 MB of RAM.

## 5b. Dashboard "Mood worlds" (measured 2026-09-29, production build)

All 17 worlds render in the viewer's browser; the Pi only serves files, so they cost it no CPU or RAM beyond static serving.
Served over the LAN, gzip: the Dashboard page itself ~111 kB first load; Three.js 186 kB, fetched only when a 3D world is first shown;
each world 1–4 kB (about 41 kB for all 17, loaded one at a time on demand). Fonts are self-hosted, no CDN.

## 6. Day-of-migration order

1. Commit and push all work. Re-check this file against `docker-compose.yml` and `.env.example`.
   The first version is tag `v1.0.0` (made on the branch then called `Raspberrypi-UI`, now `feat/sarvam-maya-core`); clone that (`git clone --branch feat/sarvam-maya-core ...`, or `git checkout v1.0.0`) so the Pi runs exactly what was tested.
2. Prepare the Pi: OS, Docker, SSD, cooling.
3. Clone, create a fresh `.env` with new secrets.
   Then set up Tailscale as described in section 4c, so the dashboard has its name before you test it.
4. Bring the stack up, restore the database and files, move the vault.
5. Run the smoke checks: log in as Administrator and as Admin_Backup, and open every module.
6. Only then close the laptop copy.
