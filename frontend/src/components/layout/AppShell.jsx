import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Zap,
  LayoutDashboard,
  Users,
  Gauge,
  ReceiptText,
  SlidersHorizontal,
  Activity,
  Bell,
  LogOut,
  Menu,
  X,
  Languages,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useLanguage } from '../../context/LanguageContext.jsx';
import { pricingSettingsApi } from '../../api/index.js';
import { useToast } from '../../context/ToastContext.jsx';
import { APP_NAME } from '../../utils/constants.js';
import { cn } from '../../utils/format.js';
import { Badge } from '../ui/Badge.jsx';

const ADMIN_NAV = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/subscribers', label: 'Subscribers', icon: Users },
  { to: '/admin/subscriptions', label: 'Ampere & Meters', icon: Gauge },
  { to: '/admin/meter-readings', label: 'Meter Readings', icon: Activity },
  { to: '/admin/tariffs', label: 'Monthly Tariffs', icon: SlidersHorizontal },
  { to: '/admin/pricing-settings', label: 'Pricing Settings', icon: SlidersHorizontal },
  { to: '/admin/bills', label: 'Monthly Bills', icon: ReceiptText },
  { to: '/admin/notifications', label: 'Notifications', icon: Bell },
];

const SUBSCRIBER_NAV = [
  { to: '/dashboard', label: 'My Subscription', icon: LayoutDashboard, end: true },
  { to: '/dashboard/bills', label: 'Bill History', icon: ReceiptText },
];

export function AppShell() {
  const { user, isAdmin, logout } = useAuth();
  const { language, toggleLanguage, t } = useLanguage();
  const toast = useToast();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = isAdmin ? ADMIN_NAV : SUBSCRIBER_NAV;

  useEffect(() => {
    let active = true;
    pricingSettingsApi.get().then(({ settings }) => {
      if (!active || !settings) return;
      try {
        localStorage.setItem('gridpay_currency_label', settings.currency_label);
        localStorage.setItem('gridpay_fixed_fee_by_amp', JSON.stringify(settings.fixed_fee_by_amp));
        localStorage.setItem('gridpay_enable_fixed_amp_fee', String(settings.enable_fixed_amp_fee));
      } catch {
        // Pricing remains available in the API even when local storage is unavailable.
      }
    }).catch((err) => {
      if (active) toast.error(t(err.message));
    });
    return () => {
      active = false;
    };
  }, [toast]);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-line">
      <div className="flex h-14 items-center justify-between px-4 border-b border-line">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-slate-900 text-white">
            <Zap className="h-4 w-4" strokeWidth={2.2} />
          </div>
          <div className="leading-tight">
            <div className="text-sm font-bold tracking-tight text-slate-900">{APP_NAME}</div>
            <div className="text-[11px] font-medium text-slate-500">
              {t(isAdmin ? 'Operator Console' : 'Subscriber Portal')}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden rounded-md p-1 text-slate-500 hover:bg-slate-100"
          aria-label={t('Close menu')}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 space-y-0.5 p-3">
        <div className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
          {t(isAdmin ? 'Management' : 'Account')}
        </div>
        {navItems.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              )
            }
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{t(label)}</span>
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-line p-3 space-y-2.5">
        <div className="rounded-md border border-line bg-slate-50 px-3 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-xs font-semibold text-slate-900">{user?.full_name}</span>
            <Badge status={user?.role} className="capitalize shrink-0" />
          </div>
          <div className="mt-0.5 truncate font-mono text-[11px] text-slate-500">
            {user?.phone_number}
          </div>
        </div>
        <button
          type="button"
          onClick={toggleLanguage}
          className="flex w-full items-center justify-center gap-2 rounded-md border border-line bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
          aria-label={language === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
        >
          <Languages className="h-3.5 w-3.5" />
          {language === 'ar' ? 'English' : 'العربية'}
        </button>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-md border border-line bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors"
        >
          <LogOut className="h-3.5 w-3.5" />
          {t('Sign out')}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:block lg:w-60 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-64 max-w-[80vw] h-full z-10">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="no-print lg:hidden sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-white px-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-md p-1.5 text-slate-700 hover:bg-slate-100"
              aria-label={t('Open menu')}
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-slate-900" />
              <span className="text-sm font-bold text-slate-900">{APP_NAME}</span>
            </div>
          </div>
          <Badge status={user?.role} className="capitalize" />
          <button
            type="button"
            onClick={toggleLanguage}
            className="rounded-md border border-line px-2 py-1 text-xs font-semibold text-slate-700"
            aria-label={language === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
          >
            {language === 'ar' ? 'EN' : 'AR'}
          </button>
        </header>

        <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export function PageHeader({ title, description, actions }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
