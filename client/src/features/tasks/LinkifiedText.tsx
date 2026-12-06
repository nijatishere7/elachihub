const URL_RE = /(https?:\/\/[^\s<>"']+)/g;

/** Mətndəki http(s) linklərini kliklənən edir (digər mətn olduğu kimi, React tərəfindən escape olunur) */
export function LinkifiedText({ text }: { text: string }) {
  const parts = text.split(URL_RE);
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <a
            key={i}
            href={part}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary-ink underline underline-offset-2 decoration-primary-ink/40 break-all hover:decoration-primary-ink"
          >
            {part}
          </a>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </>
  );
}
