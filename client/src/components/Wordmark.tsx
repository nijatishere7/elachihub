/** ƏlaçıHub yazı nişanı: "Ə" vurğu rəngində */
export function Wordmark({ className = 'text-xl' }: { className?: string }) {
  return (
    <span className={`font-bold tracking-[-0.02em] text-primary-ink ${className}`}>
      <span className="text-accent">Ə</span>laçıHub
    </span>
  );
}
