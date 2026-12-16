# ƏlaçıHub

Mentor–mentee task and progress tracking platform built for the **Əlaçı Scholarship Program**.

## Project Overview

**ƏlaçıHub** is a full-stack role-based platform for managing tasks, submissions, reviews, and progress across mentors and mentees in the Əlaçı program.

Users can create and track group, private, and personal tasks, upload attachments, receive real-time and push notifications, and manage groups through invite codes without a separate admin panel.

This project was designed and developed end-to-end — including frontend architecture, backend REST API, database models, authentication flow, and PWA support.

## Tech Stack

### Frontend
- React 19
- TypeScript
- Vite
- Tailwind CSS v4
- PWA (Service Worker & Web Push)

### Backend
- Node.js
- Express 5
- MongoDB
- Mongoose
- JWT Authentication
- Bcrypt
- Zod Validation
- Cloudinary (File Storage)
- Web Push (VAPID)

## How It Works

No admin panel — access is managed with codes:
1. Coordinator generates a one-time mentor invite code (`MNT-XXXX-XXXX`).
2. Mentor registers with the invite code and receives a group code (`ELC-XXXX-XXXX`).
3. Mentees register with the group code and view tasks once approved by the mentor.

## Platform Features

### Mentor & Mentee Workflow
- Group tasks (all or selected mentees), private 1-on-1 tasks, and personal tasks
- Recurring weekly series (2–12 weeks) and archiving after 14 days
- Task submissions via link, note, or files
- Mentor approval or revision requests with feedback
- Late-submission tracking, action history, and task comment threads

### Files & Notifications
- Direct browser-to-Cloudinary uploads (up to 5 files; 10 MB for images/docs, 50 MB for videos)
- 2-hour signed file links and automatic cleanup when tasks or users are deleted
- In-app notifications and Web Push alerts for new tasks, submissions, reviews, comments, join requests, and 24-hour deadline reminders
- Installable PWA with offline shell caching (iPhone push supported on installed app, iOS 16.4+)

### Password Recovery & Security
- Mentor generates a 1-hour one-time reset code (max 5 attempts) for a mentee; mentee resets password on the login flow
- Coordinator can run `reset-password` for mentors (forced change on next login)
- Password hashing, rate limiting, hashed codes, session invalidation on password change, and Zod validation

## Main Pages

### Auth & Public Pages
- `/giris` — Login
- `/qeydiyyat` — Sign up
- `/sifre-berpa` — Password recovery with code
- `/sifre-yenile` — Forced password update after temporary password
- `/beledci` — User guide (installation, notifications, file limits, passwords)
- `/mexfilik` — Privacy notice

### Mentee & Mentor Pages
- `/` — Tasks grouped by timeline (`/?tapsiriq=<id>` direct link)
- `/gozleme` — Pending mentor approval screen
- `/qrupum` — Mentor group code, join requests, mentee progress, reset codes
- `/profil` — Account settings, password change, push preferences, mentor switching

## Quick Start

Requires **Node.js 20+**.

```powershell
# Backend
cd server
npm install
copy .env.example .env
npm run dev:memory

# Frontend
cd ../client
npm install
npm run dev
```

Checks, CLI scripts and deployment (Render, Vercel, Cloudinary, Web Push, cron, backups): see [docs/OPERATIONS.md](docs/OPERATIONS.md).
