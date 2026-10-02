# Data & Storage

Settings › **Data & Storage** (sidebar: Settings › Data & Storage). Both admin accounts can see and change
everything here, and every change is written to the audit log (who, what, when), shown in the **System** card.

## The disks

**This Pi (shiva-raspberrypi5), today:** NVMe SSD as the boot disk (234 GB), and one Seagate HDD (916 GB) at
`/mnt/storage`, which is **Drive A**. Drive B (2 TB) isn't connected yet. With one HDD, keep the live data on the
NVMe and use the HDD for backups:

```sh
# .env on the Pi
DRIVE_A_HOST=/mnt/storage
VW_DATA_HOST=/home/shiva/pi-dashboard/data/vw-data      # Vaultwarden on the NVMe
LOCAL_STORAGE_PATH=/home/shiva/pi-dashboard/data/files  # Files on the NVMe
VW_DATA_DRIVE=boot
DB_DRIVE=boot
FILES_DRIVE=boot
# DRIVE_B_HOST: leave unset until the 2 TB drive is plugged in and marked
```

`sudo touch /mnt/storage/.pi-dashboard-drive` marks the HDD as Drive A. Everything is then backed up NVMe → Drive A.
When Drive B is added (marked, `DRIVE_B_HOST` set), boot-disk backups move to Drive B automatically; the old
backups on Drive A stay restorable from the history. In the host timer's service file set `DRIVE_A=/mnt/storage`.


| Disk | What it is | Notes |
|---|---|---|
| Boot disk | The Pi's SD card or NVMe | Postgres and the files folder live here by default |
| Drive A | Seagate 1 TB 2.5" HDD (USB) | Salvaged from a laptop: its SMART health is watched and a red warning shows on errors. Vaultwarden's data lives here |
| Drive B | Seagate 2 TB portable (USB 3.0) | Receives the backups |

A drive counts as **connected** only if a marker file is on it, so an unplugged drive (an empty mount folder) is
never mistaken for an empty drive. On the Pi, once per drive:

```sh
sudo touch /mnt/drive-a/.pi-dashboard-drive
sudo touch /mnt/drive-b/.pi-dashboard-drive
```

and in `.env`: `DRIVE_A_HOST=/mnt/drive-a`, `DRIVE_B_HOST=/mnt/drive-b`, `VW_DATA_HOST=/mnt/drive-a/vw-data`.
If a drive is unplugged it shows **Disconnected**, uploads meant for it go to the local folder instead, and backup
or restore jobs that need it **pause** with a message instead of failing halfway.

**Health (SMART, temperature, boot device)** comes from the host, because the app container has no disk access.
Install the timer on the Pi (needs `smartmontools` and `jq`):

```sh
sudo apt install smartmontools jq
sudo install -m 755 scripts/host/pi-host-stats.sh /usr/local/bin/
sudo cp scripts/host/pi-host-stats.service scripts/host/pi-host-stats.timer /etc/systemd/system/
sudo systemctl enable --now pi-host-stats.timer
```

It writes `smart-<boot|a|b>.json` and `system.json` every 10 minutes into the folder set as `HOST_STATS` in `.env`
(edit the paths in the `.service` file to match).

## Storage overview

A bar per disk (used, free, total), a **warning** badge at 85 % and **critical** at 95 %, mounted or disconnected,
SMART status and temperature, and space per module: Files (Photos, Documents, Videos, archives), Trash, Notes,
Vault (Vaultwarden's folder), Finance data and the whole database.

## Storage backends

Where files are kept: a folder on one of the drives (`pi-dashboard/files` on it), **Google Drive**, **Mega**, or any
other free provider through an **rclone** remote. All of them go through rclone (free, open source); nothing paid.

- **Google Drive**: on a computer with a browser run `rclone authorize "drive"` and paste the JSON it prints.
- **Mega**: account email and password.
- **Other**: paste the remote's lines from `rclone config show <name>` (starting with `type = …`).

Credentials are encrypted at rest with `FIELD_ENCRYPTION_KEY` and never sent back to the page (only "Token saved"
or a masked email). rclone gets them per call through environment variables; no rclone.conf is written.
**Test connection** checks that it can write there. Each file type (Photos, Videos, Documents, ZIP) can have a
**default backend**: new uploads go there; existing files stay where they are. A backend can't be removed while
files are on it or while it is a default, the cloud backup copy or the monthly Vault export target.

## Uploads

Maximum size per file, an editable list of allowed extensions (empty = any type), photos kept original or
compressed (JPEG/PNG/WebP over 3840 px are scaled down and re-encoded, kept only if smaller), and automatic
thumbnails: a 400 px JPEG made on upload (and on first view for older photos) so the Photos grid sends ~30 KB per
tile. **Generate missing thumbnails** does them all in the background.

## Backup & restore

### What is backed up, and where

| Part | Contents | From | To |
|---|---|---|---|
| Database and notes | `pg_dump` of Postgres, plus every note as Markdown | Boot (`DB_DRIVE`) | Drive B |
| Vault | Vaultwarden's SQLite database (online `.backup`, safe while it runs), attachments, sends, `rsa_key*`, `config.json` | Drive A (`VW_DATA_DRIVE`) | Drive B |
| Files | The local files folder (thumbnail cache excluded) | Boot (`FILES_DRIVE`) | Drive B |
| Files on a drive backend | `pi-dashboard/files` on that drive | A or B | the other one |

The rule is always **another drive**: A → B, B → A, boot → B (or → A while Drive B isn't plugged in). Files on Google Drive or Mega are already off the Pi
and are not copied again.

Each target holds a **restic** repository in `pi-dashboard-backups/restic`: encrypted, and deduplicated (each
backup only stores what changed, so daily backups stay small). The restic password is derived from
`FIELD_ENCRYPTION_KEY` (keep a copy of `.env` somewhere safe, off the Pi: without it neither the backups nor the
locked banking fields can be read).

### When

- **Back up now** at any time.
- **Scheduled**: daily or weekly, at a time in `DASHBOARD_TZ`. If the Pi was off at that time, the backup runs as
  soon as it's back.
- **Retention**: keep the last N backups (default 7); older restic snapshots are removed and marked "removed by
  retention" in the history.
- **Encrypted cloud copy** (optional): the database, notes and Vault (critical data only, not the files) also go to a
  restic repository on a cloud backend (`pi-dashboard/restic-critical`), encrypted the same way.

The history shows date, size (total and new), status, who started it (or *Scheduled*, or *before a restore*) and
**Restore**. If a **scheduled** backup fails, a red line appears on the Dashboard info bar until a backup succeeds.

### Restore

1. **Restore** on a backup, choose what (database and notes, Vault, files), and enter **your dashboard password**.
2. A backup of the current state is taken first (*before a restore* in the history), so the restore can be undone.
3. Then:
   - **Database**: `pg_restore --clean` in a single transaction (all or nothing), then `prisma migrate deploy` for any
     newer migrations. The backup history, jobs and audit log are kept as they are now.
   - **Files**: put back in their place. Files have unique names, so this re-adds missing files and doesn't remove
     newer ones.
   - **Vault**: staged next to Vaultwarden's data as `restore-<date>/`, never swapped under a running Vaultwarden. To
     use it:
     ```sh
     docker compose stop vaultwarden
     cd "$VW_DATA_HOST" && mkdir before-restore && mv db.sqlite3* attachments sends rsa_key* config.json before-restore/ 2>/dev/null
     cp -a restore-<date>/. . && cd -
     docker compose start vaultwarden    # log in to check, then delete before-restore/ and restore-<date>/
     ```

### Restoring by hand (dashboard gone)

```sh
export RESTIC_REPOSITORY=/mnt/drive-b/pi-dashboard-backups/restic
export RESTIC_PASSWORD=$(printf 'pi-dashboard-backup:%s' "$FIELD_ENCRYPTION_KEY" | sha256sum | cut -d' ' -f1)
restic snapshots
restic restore latest --target /tmp/restore
# database:  pg_restore --clean --if-exists --no-owner -d "$DATABASE_URL" /tmp/restore/.../staging/database/database.dump
# notes:     /tmp/restore/.../staging/database/notes/*.md
# vault:     /tmp/restore/.../staging/vault/  (copy into Vaultwarden's data folder as above)
```

### How it was tested

`npm run check:storage-api` runs a real backup, a restore of files and Vault, the password and "backup first"
rules, and checks every route refuses anyone not signed in. A deleted file was restored byte-identical. The database
restore commands (`pg_restore --clean --single-transaction`, twice over a populated database, then
`migrate deploy`) were run against a scratch copy of the database; the counts matched. A database restore through
the page replaces the live data, so it was not run on the dev database.

## Cleanup

- **Clear cache and thumbnails**: thumbnails are made again when photos are viewed.
- **Trash**: deleting a file in Files moves it here. Restore, delete for good, or empty; it empties itself after
  N days (default 30).
- **Find large files** (the 50 biggest) and **Find duplicates** (same size, then SHA-256, in the background):
  results first; ticked files go to the Trash only after you confirm. For duplicates the oldest copy is kept unless
  you change the ticks.

## Export & import

- **Export everything** (background job, the zip is kept a day): Finance, Expenses, Cashflow, Bills,
  Subscriptions and Deadlines as **CSV** (each amount in its own currency, a subtotal per currency at the end, never
  converted), Notes as **Markdown**, every module as **JSON**, and optionally the files themselves.
- **Import**: choose an export zip, see a **preview** (per module: in the file, already here, will be added), then
  **Import** adds only what's missing. Nothing already here is changed.
- Accounts, sessions, logs, storage credentials and the **Vault** are never in this zip. The Vault has its own
  **Monthly export** on the Vault page: it needs the master password and your view password, and the Excel file is
  encrypted with the view password (VAULT.md).

## System

Live CPU temperature (on the Pi), memory, uptime and load; an **SD card wear warning** when the Pi boots from an SD
card; and the **audit log** with filters by admin and by action.

## Accounts

There are exactly two accounts, both full admins: Administrator and Admin_Backup. **Reset the other admin's
password** (Settings › Admin & system) needs your own password and their name typed exactly; your own password is
changed in Profile & Security. There must always be at least one working admin (`lib/admins.ts`).

## Configuration (.env)

`DRIVE_A_HOST`, `DRIVE_B_HOST`, `HOST_STATS`, `VW_DATA_HOST`, `DB_DRIVE`, `FILES_DRIVE`, `VW_DATA_DRIVE`,
`DASHBOARD_TZ`, `FIELD_ENCRYPTION_KEY`, and for email `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`,
`SMTP_FROM`. See `.env.example`.

## Checks

```sh
npm run check:storage       # last-admin rule, backup targets, usage badges, schedule (incl. winter time)
npm run check:storage-api   # against the running app: 401s, backup, restore, admin reset refusals
```
