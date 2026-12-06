# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Mentees:** students in the Əlaçı scholarship programme. They see tasks from their mentor, mark progress, hand in work (a link or short note) and read the mentor's feedback. They also keep personal tasks.
- **Mentors:** programme mentors who run one group. They share a group code, approve join requests, assign tasks to the whole group, chosen mentees or one mentee, review hand-ins (approve or request changes, with saved feedback snippets), discuss work in per-task comments and watch each mentee's progress.
- **Coordinator:** programme staff who run terminal scripts (mentor invite codes and revoke, password reset, mentee transfer (whole group or one mentee), deactivate or delete a user, programme report). No web UI for this role.

Both roles use the app on phone and laptop about equally.

## Product Purpose

Gives the Əlaçı scholarship programme one place for mentor–mentee work: tasks with deadlines, hand-in and review, and progress tracking. Success: mentees always know what is due and what the mentor said; mentors see who is behind without chasing anyone.

## Positioning

Built for this one programme, not a generic task tool: no admin panel, onboarding only through one-time mentor invite codes and mentor-approved group codes, and a task is only "done" when the mentor approves the hand-in.

## Operating Context

- Flow: coordinator issues `MNT-…` code → mentor registers and gets a group code `ELC-…` → mentee registers with it and waits → mentor approves.
- Task types: group (all approved mentees, or a chosen subset), individual (one mentee), personal (own). A group or individual task can be created as a weekly series (2–12 copies, 7 days apart, one notification).
- Task list: grouped by time (needs review first for mentors, then overdue, today, this week, later, done); a mentor can filter by mentee and duplicate a task. Done tasks more than 14 days past their deadline move to a lazily loaded archive.
- Hand-in flow: to do → in progress → hand in (note/link required) → in review → mentor approves (locked) or requests changes (reason required) → hand in again. Late hand-ins are flagged.
- Each mentee–task pair has a comment thread between mentor and mentee (last 100 comments).
- In-app notifications (bell, polled every minute): new task, deadline change, hand-in, review result, comment, join request, reject/remove; deadline reminders 24 h before. No email or push yet.
- Installable to the home screen (web app manifest, no service worker).

## Capabilities and Constraints

- Stack: React 19 + Vite + Tailwind CSS v4 client; Express 5 + MongoDB server.
- UI language: Azerbaijani only.
- Undecided: email reminders and password self-reset (need a mail provider account), push notifications (need a push service), file upload (needs storage).
- Product decisions open: a read-only coordinator report page (conflicts with "no admin panel"), cohorts/seasons.

## Brand Commitments

- Name: **ƏlaçıHub**.
- Follow the visual style of the Əlaçı portal: clean white/light background, dark forest green as the primary colour, orange/amber accents, buttons and borders with rounded, soft edges. A dark theme must also be supported.
- Voice: formal programme tone. Address users with "siz" everywhere.

## Evidence on Hand

No logo file, testimonials or usage numbers are in the repo. Do not invent them.

## Product Principles

1. What is due next, and what the mentor said, is always one glance away.
2. The mentor's approval is the only "done" for mentor tasks; the UI never suggests otherwise.
3. Behind-schedule work is visible to the mentor early and plainly, without shaming the mentee.
4. Works the same on a phone between classes as on a laptop at a desk.
