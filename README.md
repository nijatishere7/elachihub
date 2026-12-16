# ƏlaçıHub

Mentor–mentee platform for the Əlaçı Scholarship Program: tasks, submission and review, progress tracking.

| Part | Stack |
|---|---|
| `server/` | Node.js, Express 5, MongoDB (Mongoose), JWT, zod |
| `client/` | React 19, Vite, Tailwind CSS v4, PWA |

## How it works

No admin panel. Everyone joins with codes:

1. The coordinator creates a one-time mentor code in the terminal (`MNT-XXXX-XXXX`).
2. The mentor signs up with it and gets a group code (`ELC-XXXX-XXXX`).
3. Mentees sign up with the group code and see tasks once the mentor approves them.

## Features

- **Tasks**
  - Group (all or selected mentees), private (one mentee), personal (just for yourself).
  - Weekly series (2–12 weeks).
  - Archived after 14 days.
- **Submission and review**
  - Mentees submit a link/note or files.
  - Mentors approve, or request changes with a reason.
  - Late submissions are flagged.
  - Every step is kept in the history, and each task has a comment thread.
- **Files (Cloudinary)**
  - Task materials and submission files.
  - Up to 5 files. Images/documents up to 10 MB, videos up to 50 MB.
  - Files upload straight from the browser; links are valid for 2 hours.
  - Deleted along with their task or user.
- **Notifications**
  - In-app bell plus Web Push on phones and browsers.
  - Sent for new tasks, submissions, review results, comments, a deadline 24 hours away, and join requests.
- **PWA**
  - Installable via "Add to Home Screen".
  - The app shell loads offline; data is not cached.
- **Password recovery**
  - Mentees: the mentor makes a one-time code with the key icon next to the mentee's name in My Group (valid 1 hour, 5 wrong tries). The mentee enters it via "Şifrənizi unutmusunuz?" on the login page.
  - Mentors: the coordinator runs `reset-password`.
- **Security**
  - bcrypt and rate limiting.
  - Codes are stored hashed.
  - Changing a password ends old sessions.
  - All input is validated with zod.

> **Note:** on iPhone, push works only in the installed app (iOS 16.4+).

## Pages

| Route | Who | Purpose |
|---|---|---|
| `/giris`, `/qeydiyyat`, `/sifre-berpa` | all | Login, sign-up, password recovery with a code |
| `/` | all | Tasks, grouped by time; `/?tapsiriq=<id>` links to one task |
| `/qrupum` | mentor | Group code, join requests, mentee progress, password reset codes |
| `/profil` | all | Account, password change, push settings, mentor switch (mentee) |
| `/gozleme` | mentee | Waiting for mentor approval |
| `/sifre-yenile` | all | Forced change after a temporary password |
| `/mexfilik` | public | Privacy notice |
| `/beledci` | public | User guide: install, notifications, file limits, passwords |

## Local setup

Requires Node.js 20+.

Server:

```powershell
cd server; npm install; copy .env.example .env   # then fill in .env
npm run dev          # uses the database in .env
npm run dev:memory   # temporary in-memory demo DB (prints mentor codes)
```

Client:

```powershell
cd client; npm install; npm run dev
```

Checks:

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
