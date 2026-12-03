import { Link } from 'react-router-dom';
import { PATHS } from '../routes/paths';

export function NotFoundPage() {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-10 text-center">
      <p className="text-4xl font-bold text-slate-600">404</p>
      <h1 className="mt-2 text-lg font-semibold">Səhifə tapılmadı</h1>
      <p className="mt-1 text-sm text-slate-400">Axtardığınız səhifə mövcud deyil və ya köçürülüb.</p>
      <Link to={PATHS.home} className="mt-5 inline-block px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 text-sm font-semibold">
        Tapşırıqlara qayıt
      </Link>
    </div>
  );
}
