# ƏlaçıHub Operations

Checks, CLI scripts and production setup. For the project overview, see the [README](../README.md).

## Local setup

Requires Node.js 20+.

Server:

```powershell
cd server; npm install; copy .env.example .env   # then fill in .env
npm run dev          # uses the database in .env
npm run dev:memory   # temporary in-memory demo DB (prints mentor codes)
```

Client (in a second terminal):

```powershell
cd client; npm install; npm run dev
```

## Checks

```powershell
cd server; npm test; npm run build    # API tests run on an in-memory DB
cd client; npm run lint; npm test; npm run build
```

## CLI scripts (`server/`)

All scripts connect to the database in `.env`.

| Command | What it does |
|---|---|
| `npm run mentor-invite -- --name "Ad Soyad" [--days 7]` | Mentor invite code (`--list`, `--revoke CODE`) |
| `npm run reset-password -- --email ad@x.az` | Temporary password; must be changed at first login |
| `npm run update-user -- --email ad@x.az [--name "Ad Soyad"] [--new-email yeni@x.az] [--yes]` | Fixes a name or email; without `--yes` it only previews |
| `npm run transfer-mentees -- --from a@x.az --to b@x.az` | Moves mentees to another mentor (`--mentee` for one) |
| `npm run deactivate-user -- --email ad@x.az [--undo]` | Blocks an account without deleting it |
| `npm run delete-user -- --email ad@x.az --yes` | Deletes a user, their tasks and their files |
| `npm run report [-- --out hesabat.csv]` | Progress by group, optional CSV |
| `npm run cleanup-files [-- --yes]` | Deletes old Cloudinary files not linked to anything |
| `npm run backup [-- --out <dir>]` | Writes the whole DB to `~/ElachiHub-backups/elachihub-backup-*.json.gz` (outside the project) |
| `npm run restore -- --file <path> [--yes]` | Restores a backup; without `--yes` it only previews |
| `npm run reset-all [-- --confirm <db-name>]` | **Deletes everything** (see note) |

> **`reset-all`:** wipes all collections and the Cloudinary `elachihub/` folder.
> - Without `--confirm` it only shows counts; to delete, type the database name.
> - Indexes are kept.
> - Afterwards, create a new `mentor-invite`.

## Production

### Server (Render)

- Root `server`.
- Build: `npm ci --include=dev && npm run build`.
- Start: `npm start`.
- Env: `NODE_ENV=production`, `MONGO_URI`, `JWT_SECRET` (48+ random bytes), `CLIENT_ORIGIN`, `TRUST_PROXY=1`.

Generate `JWT_SECRET`:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### Client (Vercel)

- Root `client`, `VITE_API_URL=https://<server>/api`.
- `vercel.json` handles the SPA rewrite and `sw.js` caching.

### Files: Cloudinary (optional)

- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`.
- If empty, file upload is hidden.

### Push: Web Push (optional)

- Generate keys with `npx web-push generate-vapid-keys`, then set `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`.
- If empty, only in-app notifications work.

> **Note:** don't change the VAPID keys later, or every device must subscribe again.

### Reminders: cron (required on free Render)

1. Set `CRON_SECRET` (32+ chars).
2. On [cron-job.org](https://cron-job.org), add a job every 10 minutes:
   - `POST https://<server>/api/internal/reminders`
   - Header: `Authorization: Bearer <CRON_SECRET>`
   - It wakes the server and sends reminders.
3. If file upload is on, add a second job **once a day**:
   - `POST https://<server>/api/internal/cleanup-files` (same header)
   - It deletes unlinked Cloudinary files older than 24 hours.

> **Notes:**
> - Free Render sleeps when idle, and the built-in timer stops with it.
> - The Cloudinary Admin API has an hourly limit, so don't call cleanup more often.

### Monitoring

- Render: set Health Check Path to `/api/health`; it returns 503 if the DB is down.
- Optional: a free UptimeRobot check on the same URL.
- Errors appear in the Render logs tagged `[server error]` and `[client error]`.

### MongoDB Atlas

- Network Access: allow Render's outbound IPs (service → Connect → Outbound).
- Add your own IP temporarily while running scripts.
- Use a strong DB user password.

### Backups

- Atlas M0 has no automatic backups: run `npm run backup` weekly.

> **Note:** backup files are not encrypted and hold all user data (emails, password hashes).
> - Don't keep them in synced folders (OneDrive, Dropbox).
> - Put them in an encrypted archive (e.g. 7-Zip AES-256) before moving them anywhere.
