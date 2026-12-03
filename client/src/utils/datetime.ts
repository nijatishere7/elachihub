/**
 * <input type="datetime-local"> saat qurşağı olmadan yerli vaxt saxlayır ("2026-12-05T14:00").
 * Serverə həmişə saat qurşağı ilə ISO formatında göndəririk, əks halda vaxt sürüşür.
 */
export const localInputToIso = (value: string): string => new Date(value).toISOString();

/** Serverdən gələn ISO vaxtı datetime-local sahəsi üçün YERLİ vaxta çevirir */
export const isoToLocalInput = (iso: string): string => {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

// Bəzi brauzerlərdə az-AZ lokalı tam deyil ("2026 M12 20"), ona görə ay adlarını özümüz yazırıq
const MONTHS = [
  'yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun',
  'iyul', 'avqust', 'sentyabr', 'oktyabr', 'noyabr', 'dekabr',
];

/** Məs: "20 dekabr 2026, 14:30" (istifadəçinin yerli vaxtı ilə) */
export const formatDeadline = (iso: string): string => {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** Məs: "indicə", "5 dəq əvvəl", "3 saat əvvəl", "2 gün əvvəl"; daha köhnəsi tam tarixlə */
export const formatRelative = (iso: string, now: number): string => {
  const diffMin = Math.floor((now - new Date(iso).getTime()) / 60_000);
  if (diffMin < 1) return 'indicə';
  if (diffMin < 60) return `${diffMin} dəq əvvəl`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours} saat əvvəl`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays} gün əvvəl`;
  return formatDeadline(iso);
};
