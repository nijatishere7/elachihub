---
version: 1
slug: "client-src"
primary_target: "client/src"
related_targets: []
---

## Scope

Whole ƏlaçıHub client (all routes). Visitor mode: Operate. Build path: code-led (Operate surface; no image generation).

## Audience and task

Mentees see what is due, hand in work, read mentor feedback. Mentors approve join requests, assign tasks, review hand-ins, watch who is behind. Phone and laptop equally. Formal "siz" voice.

## Direction contract

THESIS: A calm programme workspace in the Əlaçı portal's colours, where the next deadline and the mentor's last word are always readable. Refuses the dark-slate Tailwind dashboard with neon status pills and a row of big-number stat tiles.

OWN-WORLD: Light, faintly green-tinted paper ground with white working surfaces; dark forest green carries primary actions, the active nav and approved states; orange-amber marks what needs attention (pending joins, in review, deadline soon); rust only for overdue and destructive. Soft rounded corners (8px controls, 12px panels), hairline borders, no glow, no glass. System sans, tabular numerals for dates and counts. The wordmark's "Ə" is amber. A dark theme follows the OS, same roles.

STORY: The user opens the app, sees a one-line status of their work (progress, what is urgent, what waits for review), then the task list ordered by deadline; each task shows its state, deadline and the next action in place. Mentors handle approvals from the same list and the Qrupum page.

FIRST VIEWPORT: Green-on-white top bar with wordmark, nav, bell and account. Below, a single status strip (progress bar with "x / y" plus urgent and in-review counts as inline text, not tiles). Then a two-column layout on laptop: create form left (1/3), filter buttons and task list right (2/3); on phone the list comes first and the create form follows.

FORM: Operate surface, no seed roll; seed: none (operate) — layout keeps the incumbent information architecture (status strip, create form + task list; on Qrupum code, joins, progress); the user's brand answer pins the visual world — "Align with the visual style of the Əlaçı portal: a clean white/light background, dark forest green as the primary color, orange/amber accents, and buttons and borders with rounded/soft edges (including support for a dark theme)."

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved

No official logo file; wordmark is typeset.
