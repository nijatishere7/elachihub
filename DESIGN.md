---
name: ƏlaçıHub
description: Mentor–mentee workspace for the Əlaçı scholarship programme, in the Əlaçı portal's forest green and amber.
colors:
  ground: "#f4f7f4"
  surface: "#ffffff"
  surface-2: "#edf2ee"
  raised: "#ffffff"
  line: "#d5ded8"
  line-strong: "#b3c1b8"
  ink: "#15241d"
  muted: "#4f6158"
  primary: "#1e4d38"
  primary-hover: "#163c2b"
  primary-ink: "#1e4d38"
  primary-soft: "#e2eee6"
  on-primary: "#ffffff"
  accent: "#d9821e"
  accent-ink: "#8a4b06"
  accent-soft: "#fcefd9"
  on-accent: "#2a1705"
  danger: "#b42318"
  danger-ink: "#9a1c12"
  danger-soft: "#fdecea"
  ground-dark: "#0e1512"
  surface-dark: "#151f1a"
  surface-2-dark: "#1c2822"
  raised-dark: "#2a3a32"
  line-dark: "#2a3832"
  line-strong-dark: "#3d4f46"
  ink-dark: "#e6eee9"
  muted-dark: "#a2b3aa"
  primary-dark: "#2e7d57"
  primary-hover-dark: "#36906a"
  primary-ink-dark: "#86d3aa"
  primary-soft-dark: "#1c3428"
  accent-dark: "#e99a45"
  accent-ink-dark: "#f2b670"
  accent-soft-dark: "#382915"
  danger-dark: "#c0392b"
  danger-ink-dark: "#f2918a"
  danger-soft-dark: "#3a1d1a"
typography:
  display:
    fontFamily: "system-ui, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.33
    letterSpacing: "-0.02em"
  wordmark:
    fontFamily: "system-ui, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "system-ui, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.55
  title:
    fontFamily: "system-ui, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.5
  body:
    fontFamily: "system-ui, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
  label:
    fontFamily: "system-ui, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.43
  caption:
    fontFamily: "system-ui, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.33
  code:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
    fontSize: "1rem"
    fontWeight: 600
    letterSpacing: "0.05em"
rounded:
  sm: "4px"
  md: "6px"
  lg: "8px"
  xl: "12px"
  full: "9999px"
spacing:
  xs: "6px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  2xl: "24px"
  3xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
    padding: "10px 16px"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  button-primary-small:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.lg}"
    padding: "6px 12px"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "10px 16px"
  button-secondary-hover:
    backgroundColor: "{colors.surface-2}"
  button-danger:
    backgroundColor: "{colors.danger}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.lg}"
    padding: "10px 16px"
  button-icon:
    textColor: "{colors.muted}"
    rounded: "{rounded.lg}"
    padding: "8px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.lg}"
    padding: "10px 12px"
  panel:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.xl}"
    padding: "20px"
  nav-item:
    textColor: "{colors.muted}"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
    padding: "8px 12px"
  nav-item-active:
    backgroundColor: "{colors.primary-soft}"
    textColor: "{colors.primary-ink}"
  segment:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.muted}"
    rounded: "{rounded.lg}"
    padding: "4px"
  segment-selected:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.primary-ink}"
    rounded: "{rounded.md}"
    padding: "6px 12px"
  status-todo:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.muted}"
    rounded: "{rounded.lg}"
    padding: "4px 10px"
  status-in-progress:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary-ink}"
    rounded: "{rounded.lg}"
    padding: "4px 10px"
  status-submitted:
    backgroundColor: "{colors.accent-soft}"
    textColor: "{colors.accent-ink}"
    rounded: "{rounded.lg}"
    padding: "4px 10px"
  status-changes-requested:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.accent-ink}"
    rounded: "{rounded.lg}"
    padding: "4px 10px"
  status-done:
    backgroundColor: "{colors.primary-soft}"
    textColor: "{colors.primary-ink}"
    rounded: "{rounded.lg}"
    padding: "4px 10px"
  count-badge:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    typography: "{typography.caption}"
    rounded: "{rounded.full}"
    height: "20px"
---

# Design System: ƏlaçıHub

## Overview

**Creative North Star: "The Programme Desk"**

A calm, well-kept desk in the Əlaçı portal's colours. Light, faintly green-tinted paper ground; white working surfaces on top; dark forest green for whatever moves work forward; amber only where something is waiting on a person. The interface is a tool used between classes and at a laptop in equal measure, so it stays quiet, dense enough to scan a week of tasks at once, and never decorative. The next deadline and the mentor's last word must always be readable at a glance.

Depth comes from tone and hairline borders, not shadow. Colour carries meaning, not mood: green means progress or approval, amber means attention, rust means overdue or destructive, and nothing else gets a hue. The status of the whole workload is a single sentence-like strip, not a wall of big-number tiles. The dark theme follows the OS and keeps every role identical; only the values change.

Rejected outright: the dark-slate Tailwind dashboard with neon status pills, rows of stat tiles, glow, glass and gradients.

**Key Characteristics:**
- Light green-tinted ground (`ground`) with white panels (`surface`); dark theme via `prefers-color-scheme`, same roles.
- Forest green primary for actions, active nav, progress and approval.
- Amber for attention (in review, changes requested, due soon, pending joins, unread counts); rust only for overdue and delete.
- Flat surfaces, 1px hairline borders, 8px controls, 12px panels.
- System sans throughout, tabular numerals for every date and count.
- Typeset wordmark "ƏlaçıHub" with an amber "Ə".
- Formal Azerbaijani "siz" voice; deadlines are "Son tarix".

## Colors

A restrained two-accent palette on green-grey neutrals: forest green leads, amber signals, rust is held in reserve. All values live as CSS custom properties (`--c-*`) in `client/src/index.css` and are exposed to Tailwind as `bg-*`, `text-*`, `border-*` utilities; the `-dark` keys in the frontmatter are the same tokens under `prefers-color-scheme: dark`.

### Primary
- **Əlaçı Forest Green** (`primary`): primary buttons, progress-bar fills, the group-code chip, approved and in-progress states. Its hover step is **Deep Forest** (`primary-hover`). In dark mode it lifts to a mid green so white text still reads.
- **Forest Ink** (`primary-ink`): green used as text, icons, links, focus rings and the wordmark body. Same value as primary in light; a pale mint in dark, because the fill green is too dark to read as text on a dark ground.
- **Approved Wash** (`primary-soft`): background of "Təsdiqləndi" status, the active nav item, the approved-feedback box.

### Secondary
- **Portal Amber** (`accent`): solid fill for count badges (pending joins, unread notifications) and the "Ə" of the wordmark. Text on it is **Burnt Umber** (`on-accent`), never white.
- **Amber Ink** (`accent-ink`): text for attention states: "Yoxlamada", "Düzəliş lazımdır", due-within-48-hours, items awaiting review.
- **Attention Wash** (`accent-soft`): background of the in-review box, the review row awaiting a decision, the pending-joins panel, notice boxes, text selection.

### Tertiary
- **Rust** (`danger`): filled destructive buttons (delete, reject in confirm dialogs) only.
- **Rust Ink** (`danger-ink`) and **Rust Wash** (`danger-soft`): overdue deadline text, "Gecikmə ilə" late badge, error boxes and error toasts, hover state of delete icons.

### Neutral
- **Paper Ground** (`ground`): page background behind everything.
- **White Sheet** (`surface`): panels, cards, inputs, top bar, dialogs, toasts.
- **Tinted Sheet** (`surface-2`): progress-bar tracks, segmented-control well, neutral chips, hover fills, "Görüləcək" status.
- **Raised Segment** (`raised`): the selected segment in a segmented control. White in light; a lighter green-grey in dark so the selection stays visible on the well.
- **Hairline** (`line`) / **Firm Line** (`line-strong`): panel and divider borders / input and secondary-button borders.
- **Forest Ink Black** (`ink`) / **Moss Grey** (`muted`): body text / secondary text, hints, metadata, inactive nav.

### Named Rules
**The Three Meanings Rule.** Green = progress or approved. Amber = needs a person's attention (submitted, changes requested, due soon, pending join). Rust = overdue or destructive. No colour is used for decoration, and no fourth status hue is introduced.

**The Rust Reserve Rule.** Rust appears only when a deadline has passed or an action destroys data. "Changes requested" is amber, not red; it is a normal step, not a failure.

**The Neutral Type Rule.** Task type (Qrup / Fərdi / Şəxsi) is shown as muted icon + text, never coloured, so it cannot compete with status.

## Typography

**Display Font:** system-ui (with Segoe UI, Roboto, Helvetica Neue, Arial, sans-serif)
**Body Font:** same system stack
**Label/Mono Font:** ui-monospace, used only for the group / invite code

**Character:** One native sans at every level, weight and size doing the hierarchy. It renders Azerbaijani diacritics (ə, ı, ş, ç, ğ) cleanly on every phone and laptop with zero font loading.

### Hierarchy
- **Display** (700, 1.5rem, tracking -0.02em): single page title on auth / waiting / password pages.
- **Wordmark** (700, 1.25rem in the top bar, 1.5rem above auth cards, tracking -0.02em): "ƏlaçıHub", body in `primary-ink`, "Ə" in `accent`.
- **Headline** (600, 1.125rem): section headings: "Tapşırıqlar", "Yeni tapşırıq", "Qrup kodu", "Mentilərin irəliləyişi".
- **Title** (600, 1rem): task titles in cards, dialog titles.
- **Body** (400, 0.875rem): almost all running text, notes, feedback, inputs. Notes cap at 70ch.
- **Label** (500, 0.875rem): form labels, nav items, button text (600 on buttons), filter segments.
- **Caption** (500, 0.75rem): type badge, status chip in review rows, notification timestamps, count badges (700).

### Named Rules
**The Tabular Rule.** Every date, time, count and percentage uses `font-variant-numeric: tabular-nums` (`<time>` and `.nums`), so counts and deadlines never jitter as they change.

**The One Family Rule.** No webfonts and no second display face; hierarchy is weight and size only.

## Layout

Single centred column, max width 72rem (`max-w-6xl`), 16px side padding, 24px vertical gap between page sections. Spacing follows a 4px base: 6px icon-text gaps, 8 and 12px inside components, 16–20px panel padding (24–32px on auth cards), 24px between columns.

- **Top bar:** sticky, white, hairline bottom border. Laptop: wordmark, nav, bell, name/role, logout in one row. Phone: row one wordmark + bell + logout, row two the nav.
- **Tasks page:** status strip across the full width; below it a 3-column grid on `lg` (≥1024px): create form 1/3 on the left (sticky under the bar), filter + task list 2/3 on the right. On phone the order flips: **task list first, create form after it.**
- **Auth pages:** wordmark above a single 28rem panel, centred vertically.
- **Qrupum:** stacked panels: group code + pending joins + mentee chips, then the per-mentee progress list (name, bar, percent, "x / y təsdiqlənib").
- Breakpoints: `sm` 640px (top bar to one row, user name shown), `md` 768px (status strip to one row), `lg` 1024px (two-column tasks).

### Named Rules
**The List First Rule.** On phone, what is due comes before any way of creating more work.

## Elevation & Depth

Flat by default. Panels, cards, inputs and the top bar sit on the ground with a 1px hairline border and no shadow; hierarchy comes from the ground-vs-surface tone step and from tinted washes (`primary-soft`, `accent-soft`). Shadows exist only on things that float above the page.

### Shadow Vocabulary
- **Segment lift** (`box-shadow: 0 1px 3px rgb(0 0 0 / 0.12)`): the selected segment in a segmented control.
- **Toast** (`box-shadow: 0 8px 24px -8px rgb(0 0 0 / 0.25)`): bottom-right toasts.
- **Popover** (`box-shadow: 0 16px 40px -12px rgb(0 0 0 / 0.3)`): notifications dropdown.
- **Dialog** (`box-shadow: 0 24px 48px -12px rgb(0 0 0 / 0.35)`, backdrop `rgb(0 0 0 / 0.4)`): native `<dialog>` confirm.

### Named Rules
**The Floating-Only Shadow Rule.** A shadow means "this is above the page" (toast, popover, dialog, selected segment). Cards and panels never get one. No glow, no glass, no blur.

## Shapes

Soft, consistent corners echoing the portal: 8px (`lg`) on every control (buttons, inputs, selects, nav items, status chips, notice boxes, review highlight), 12px (`xl`) on every container (panels, task cards, dialogs, toasts, popover), 6px (`md`) for selected segments and small review-row chips, 4px (`sm`) for the inline late badge, full pill for count badges, progress bars, notification dots and removable mentee chips. Borders are 1px; `line` on containers and dividers, `line-strong` on inputs and secondary buttons. Status chips carry a 1px border tinted from their own role colour.

## Components

### Buttons
Solid, compact, unfussy.
- **Shape:** gently rounded (8px).
- **Primary:** forest green fill, white text, 600 weight, 10px × 16px (small: 6px × 12px). Leading 14–16px icon optional with 6px gap.
- **Hover / Focus:** hover darkens to `primary-hover`; focus is a 2px `primary-ink` outline, 2px offset (global `:focus-visible`). Disabled: 50% opacity, not-allowed cursor.
- **Secondary:** white fill, `line-strong` border, ink text; hover fills `surface-2`. Used for cancel, withdraw, request changes, reject.
- **Danger:** rust fill, white text; only as the confirm button of a destructive dialog.
- **Icon:** 8px padding, muted icon, hover ink on `surface-2`; delete icons hover to rust ink on rust wash.

### Status chips
- **Style:** 8px radius, 1px border, 0.875rem 500 (0.75rem in review rows). Roles from `STATUS_CLASS`: Görüləcək = tinted sheet + muted; İcradadır = white + green-ink border/text; Yoxlamada = amber wash + amber ink; Düzəliş lazımdır = white + amber border/text; Təsdiqləndi = green wash + green ink.
- **State:** for a mentee on their own work the chip becomes a `<select>` with the same styling. For mentor tasks "done" reads "Təsdiqləndi"; only personal tasks say "Tamamlandı".

### Cards / Containers
- **Corner Style:** 12px.
- **Background:** `surface` on `ground`.
- **Shadow Strategy:** none (see Elevation).
- **Border:** 1px `line`; overdue task card border turns rust at 40%; a card reached from a notification gets an amber border + 2px amber ring for a few seconds.
- **Internal Padding:** 16px phone, 20px laptop. A task card footer, above a hairline, always shows "Son tarix: …" with a clock icon (rust + "· gecikir" when overdue) and "Təsdiqlənib" in green when done.

### Inputs / Fields
- **Style:** white fill, 1px `line-strong`, 8px radius, 10px × 12px, 0.875rem; placeholder in muted; label above in 500 weight with 6px gap.
- **Focus:** border shifts to `primary-ink` plus the global focus outline; caret and native accent colour are green.
- **Error:** form errors appear in a rust-wash box above the form; notices in an amber-wash box.

### Navigation
- Items are 8px-radius pills with icon + label, 0.875rem 500. Inactive: muted, hover ink on `surface-2`. Active: green wash + green ink. Mentor's "Qrupum" carries an amber count badge for pending joins. The bell shows an amber unread badge ringed in `surface`.

### Segmented filter
- A `surface-2` well with 1px hairline and 4px padding; segments are 6px-radius, muted text with a tabular count at 70% opacity. Selected segment: `raised` fill, green ink, segment-lift shadow. Uses `aria-pressed`.

### Status strip (signature)
- One panel, one line on laptop: left, "Ümumi irəliləyiş" with "**done** / total tamamlanıb · %" and a 8px green progress bar on a `surface-2` track; right, inline text items with 16px icons: overdue count in rust (only when > 0), due-within-48-hours in amber ink (muted when zero), and for mentors "iş yoxlamanızı gözləyir" in amber ink. Wraps to two rows on phone. Never tiles, never big numbers.

### Hand-in and review blocks
- Mentee: amber-wash box "Yoxlamadadır · date" with a "Geri götür" secondary button; amber-wash box "Mentor düzəliş istəyir" with the feedback; green-wash box "Mentor işinizi təsdiqlədi". Late hand-ins carry the small rust "Gecikmə ilə" badge.
- Mentor: each mentee is a row divided by hairlines; a row awaiting review is highlighted in amber wash (60%) with a feedback textarea and "Düzəliş istə" (secondary) + "Təsdiqlə" (primary), right-aligned.

### Task list grouping
- The list is split into time groups with a small 600-weight muted heading and a tabular count: for mentors "Yoxlama gözləyir" first (anchor `#bucket-review`, linked from the status strip), then "Gecikən", "Bu gün", "Bu həftə", "Sonra" and "Tamamlanıb". The done group is a `<details>` closed by default, with a chevron that turns 180°.
- **Archive:** below the list, a second `<details>` "Arxiv (N) · 14 gündən köhnə tamamlanmışlar", shown only when N > 0. It loads its cards only on first open (pulse placeholder panel while loading) and follows the same mentee and type filters.
- A mentor card for chosen mentees shows "→ N seçilmiş menti" in muted text next to the type.

### Comment thread
- A muted toggle "Şərhlər (N)" with a speech icon sits beside "Tarixçə" under each review row (mentor) and under the hand-in block (mentee). Open, it lists comments as `surface-2` bubbles (8px radius) with "author · date" in 500 weight; the viewer's own comments read "Siz". A one-row textarea with a small primary send icon button closes the thread.

### Saved feedback snippets
- Under the mentor's feedback textarea: pill chips (full radius, 1px `line`, 0.75rem) that insert the snippet on click, each with a small × to delete; a muted "+ Hazır rəy kimi saxla" text button saves the current text. Max 12, stored per user in this browser only.

### Create form options
- "Kimə aiddir?" select: whole group, chosen mentees (checkbox list in a 1px `line` box, scrolls past 12rem, with "N seçilib" count), one mentee, personal.
- "Hər həftə təkrarla" checkbox reveals an indented weeks select (2–12); the deadline label becomes "İlk son tarix" and the button "N tapşırıq yarat".

### Feedback (toasts and confirm)
- Toasts: bottom-right, max 4, 12px radius, white with green check (success, 3s) or rust wash with rust ink (error, 6s, `role="alert"`).
- Confirm: native `<dialog>` with `showModal()`, 24rem max, 24px padding, title + muted message, "Ləğv et" secondary and the confirm action right-aligned; destructive confirms show a rust warning icon and a danger button.

### Group code
- Monospace, 600, wide tracking, in a green-wash chip with a faint green border, flanked by copy and regenerate icon buttons.

## Do's and Don'ts

### Do:
- **Do** take every colour from the `--c-*` tokens so the dark theme follows automatically; never hard-code a hex in a component.
- **Do** map status by the Three Meanings Rule: green for progress/approved, amber for submitted / changes requested / due soon / pending, rust only for overdue and destructive.
- **Do** summarise workload in the one-line status strip with inline text counts.
- **Do** use 8px radius on controls and 12px on containers, with 1px hairline borders.
- **Do** put `tabular-nums` on every date, time, count and percent.
- **Do** write formal Azerbaijani with "siz" ("Kodu mentilərinizlə paylaşın", "Daxil olun"), and label deadlines "Son tarix".
- **Do** show the task list before the create form on phone.
- **Do** keep the wordmark typeset: "ƏlaçıHub", bold, green body, amber "Ə".

### Don't:
- **Don't** build rows of big-number stat tiles or KPI cards.
- **Don't** use the dark-slate dashboard look, neon status pills, glow, glass, gradients or blur.
- **Don't** put shadows on panels or cards; shadows are for toasts, popovers, dialogs and the selected segment only.
- **Don't** colour "changes requested" or "due soon" red; red is overdue or delete.
- **Don't** colour task-type badges; type stays muted icon + text.
- **Don't** call a mentor task "Tamamlandı" before the mentor approves; it is "Təsdiqləndi".
- **Don't** write "Deadline", or address the user with "sən".
- **Don't** put white text on amber; use `on-accent`.
