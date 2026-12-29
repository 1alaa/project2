import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button.jsx';

export function NotFoundPage() {
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center px-4 text-center">
      <div className="font-mono text-xs font-semibold uppercase tracking-widest text-slate-400">
        Error 404
      </div>
      <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">Page not found</h1>
      <p className="mt-1 text-sm text-slate-500 max-w-sm">
        The page you requested does not exist or has been moved.
      </p>
      <Link to="/" className="mt-5">
        <Button>Return to dashboard</Button>
      </Link>
    </div>
  );
}
