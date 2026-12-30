import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';

export function NotFoundPage() {
  const { t } = useLanguage();
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center px-4 text-center">
      <div className="font-mono text-xs font-semibold uppercase tracking-widest text-slate-400">
        Error 404
      </div>
      <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">{t('Page not found')}</h1>
      <p className="mt-1 text-sm text-slate-500 max-w-sm">
        {t('The page you requested does not exist or has been moved.')}
      </p>
      <Link to="/" className="mt-5">
        <Button>{t('Return to dashboard')}</Button>
      </Link>
    </div>
  );
}
