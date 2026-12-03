import type { ReactNode } from 'react';
import { cardClass } from './ui';

/** Giriş, qeydiyyat, gözləmə kimi tək kartlı səhifələr üçün ümumi çərçivə */
export function AuthCard({ title, subtitle, children }: { title: ReactNode; subtitle?: ReactNode; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4">
      <div className={cardClass}>
        <div className="mb-6">
          <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">ƏlaçıHub</span>
          <h1 className="text-2xl font-bold mt-1">{title}</h1>
          {subtitle && <p className="text-sm text-slate-400 mt-1">{subtitle}</p>}
        </div>
        {children}
      </div>
    </div>
  );
}
