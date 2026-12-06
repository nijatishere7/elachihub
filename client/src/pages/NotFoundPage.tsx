import { Link } from 'react-router-dom';
import { PATHS } from '../routes/paths';
import { panelClass, primaryButtonClass } from '../components/ui';

export function NotFoundPage() {
  return (
    <div className={`p-10 text-center ${panelClass}`}>
      <h1 className="text-lg font-semibold">Səhifə tapılmadı</h1>
      <p className="mt-1.5 text-sm text-muted">Axtardığınız səhifə mövcud deyil və ya köçürülüb.</p>
      <Link to={PATHS.home} className={`mt-5 ${primaryButtonClass}`}>
        Tapşırıqlara qayıdın
      </Link>
    </div>
  );
}
