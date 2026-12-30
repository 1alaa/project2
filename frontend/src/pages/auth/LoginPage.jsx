import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Zap, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { APP_NAME } from '../../utils/constants.js';
import { Button } from '../../components/ui/Button.jsx';
import { Field, Input } from '../../components/ui/FormControls.jsx';

export function LoginPage() {
  const { login } = useAuth();
  const { language, toggleLanguage, t } = useLanguage();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(identifier.trim(), password);
      navigate(user.role === 'admin' ? '/admin' : '/dashboard', { replace: true });
    } catch (err) {
      setError(t(err.message || 'Sign in failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen utility-grid-bg flex flex-col justify-center items-center px-4 py-12">
      <button
        type="button"
        onClick={toggleLanguage}
        className="fixed right-4 top-4 rounded-md border border-line bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs"
        aria-label={language === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
      >
        {language === 'ar' ? 'EN' : 'العربية'}
      </button>
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center gap-3 justify-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-white shadow-xs">
            <Zap className="h-5 w-5" />
          </div>
          <div>
            <div className="text-lg font-bold tracking-tight text-slate-900">{APP_NAME}</div>
            <div className="text-xs font-medium text-slate-500">
              {t('Generator & Electricity Subscription Platform')}
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-line bg-white p-6 shadow-xs">
          <div className="mb-5">
            <h1 className="text-lg font-semibold text-slate-900">{t('Sign in to your account')}</h1>
            <p className="mt-1 text-xs text-slate-500">
              {t('Enter your registered phone number or email address.')}
            </p>
          </div>

          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-medium text-red-800">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Field label={t('Phone Number or Email')} required>
              <Input
                type="text"
                placeholder="+96170100101 or name@example.com"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                autoComplete="username"
                required
              />
            </Field>

            <Field label={t('Password')} required>
              <Input
                type="password"
                placeholder={t('Enter your password')}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
            </Field>

            <Button type="submit" loading={submitting} className="w-full" size="lg">
              {t('Sign in')}
            </Button>
          </form>

          <p className="mt-5 text-center text-xs text-slate-500">
            {t('New subscriber?')}{' '}
            <Link to="/signup" className="font-semibold text-slate-900 hover:underline">
              {t('Create an account')}
            </Link>
          </p>
        </div>

        <div className="mt-4 rounded-lg border border-line bg-white/80 px-4 py-3 text-[11px] text-slate-600">
          <div className="font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
            {t('Demo Seed Credentials')}
          </div>
          <div className="grid grid-cols-1 gap-1 font-mono">
            <div>
              <span className="font-sans font-semibold text-slate-700">{t('Admin')}:</span>{' '}
              admin@gridpay.local / ChangeMeAdmin123!
            </div>
            <div>
              <span className="font-sans font-semibold text-slate-700">{t('Subscriber')}:</span>{' '}
              +96170100101 / ChangeMeUser123!
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
