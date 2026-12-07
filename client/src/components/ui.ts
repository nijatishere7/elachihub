// Ümumi Tailwind sinifləri (rənglər index.css-dəki tokenlərdən gəlir)
export const panelClass = 'bg-surface border border-line rounded-xl';
export const inputClass =
  'w-full min-w-0 px-3 py-2.5 rounded-lg bg-surface border border-line-strong text-sm text-ink placeholder:text-muted focus:border-primary-ink transition-colors';
export const labelClass = 'block text-sm font-medium text-ink mb-1.5';
export const hintClass = 'text-sm text-muted';

const button = 'inline-flex items-center justify-center gap-1.5 rounded-lg font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed';
export const primaryButtonClass = `${button} px-4 py-2.5 text-sm bg-primary text-on-primary hover:bg-primary-hover`;
export const secondaryButtonClass = `${button} px-4 py-2.5 text-sm bg-surface border border-line-strong text-ink hover:bg-surface-2`;
export const dangerButtonClass = `${button} px-4 py-2.5 text-sm bg-danger text-white hover:brightness-110`;
export const smallPrimaryButtonClass = `${button} px-3 py-1.5 text-sm bg-primary text-on-primary hover:bg-primary-hover`;
export const smallSecondaryButtonClass = `${button} px-3 py-1.5 text-sm bg-surface border border-line-strong text-ink hover:bg-surface-2`;
export const iconButtonClass =
  'inline-flex items-center justify-center p-2 rounded-lg text-muted hover:text-ink hover:bg-surface-2 transition-colors disabled:opacity-50';
export const linkClass = 'text-primary-ink font-medium underline underline-offset-2 decoration-primary-ink/40 hover:decoration-primary-ink';

export const errorBoxClass = 'mb-4 p-3 rounded-lg bg-danger-soft border border-danger/30 text-danger-ink text-sm';
export const noticeBoxClass = 'mb-4 p-3 rounded-lg bg-accent-soft border border-accent/40 text-accent-ink text-sm';
