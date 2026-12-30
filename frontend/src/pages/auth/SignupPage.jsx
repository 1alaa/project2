import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Zap, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { APP_NAME } from '../../utils/constants.js';
import { Button } from '../../components/ui/Button.jsx';
import { Field, Input } from '../../components/ui/FormControls.jsx';

export function SignupPage() {
  const { signup } = useAuth();
  const { language, toggleLanguage, t } = useLanguage();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    full_name: '',
    phone_number: '',
    email: '',
    password: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await signup({
        full_name: form.full_name.trim(),
        phone_number: form.phone_number.trim(),
        email: form.email.trim() || undefined,
        password: form.password,
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(t(err.message || 'Account creation failed.'));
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
            <div className="text-xs font-medium text-slate-500">{t('Subscriber Registration')}</div>
          </div>
        </div>

        <div className="rounded-lg border border-line bg-white p-6 shadow-xs">
          <div className="mb-5">
            <h1 className="text-lg font-semibold text-slate-900">{t('Create subscriber account')}</h1>
            <p className="mt-1 text-xs text-slate-500">
              {t('Register to track your generator ampere plan and monthly bills.')}
            </p>
          </div>

          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-medium text-red-800">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Field label={t('Full Name')} required>
              <Input
                type="text"
                placeholder="Karim Haddad"
                value={form.full_name}
                onChange={handleChange('full_name')}
                required
              />
            </Field>

            <Field label={t('Phone Number')} hint={t('Digits with optional leading + (must be unique).')} required>
              <Input
                type="tel"
                placeholder="+96170123456"
                value={form.phone_number}
                onChange={handleChange('phone_number')}
                required
              />
            </Field>

            <Field label={t('Email Address')} hint={t('Optional — used for email bill notifications and login.')}>
              <Input
                type="email"
                placeholder="name@example.com"
                value={form.email}
                onChange={handleChange('email')}
              />
            </Field>

            <Field label={t('Password')} hint={t('Minimum 8 characters.')} required>
              <Input
                type="password"
                placeholder={t('Create a strong password')}
                value={form.password}
                onChange={handleChange('password')}
                minLength={8}
                required
              />
            </Field>

            <Button type="submit" loading={submitting} className="w-full" size="lg">
              {t('Create account')}
            </Button>
          </form>

          <p className="mt-5 text-center text-xs text-slate-500">
            {t('Already registered?')}{' '}
            <Link to="/login" className="font-semibold text-slate-900 hover:underline">
              {t('Sign in')}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
