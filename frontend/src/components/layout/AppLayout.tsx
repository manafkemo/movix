import { ReactNode, useEffect, useRef, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  ChevronDown,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Truck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ROLE_LABELS } from '../../lib/constants';
import { RoleCode } from '../../types/auth';
import { BrandLogo } from '../ui/BrandLogo';

interface NavItem {
  label: string;
  to: string;
  icon: ReactNode;
  roles?: RoleCode[];
  phaseBadge?: string;
}

const NAV_ITEMS: NavItem[] = [
  {
    label: 'لوحة التحكم',
    to: '/',
    icon: <LayoutDashboard className="h-5 w-5" aria-hidden="true" />,
  },
  {
    label: 'إدارة الطلبات',
    to: '/orders',
    icon: <ClipboardList className="h-5 w-5" aria-hidden="true" />,
    roles: ['SUPER_ADMIN', 'OPERATIONS_MANAGER', 'ORDER_ENTRY', 'ACCOUNTANT'],
  },
  {
    label: 'إدارة السائقين',
    to: '/drivers',
    icon: <Truck className="h-5 w-5" aria-hidden="true" />,
    roles: ['SUPER_ADMIN', 'OPERATIONS_MANAGER', 'ORDER_ENTRY'],
  },
  {
    label: 'الإدارة المالية',
    to: '/finance',
    icon: <Wallet className="h-5 w-5" aria-hidden="true" />,
    roles: ['SUPER_ADMIN', 'ACCOUNTANT', 'OPERATIONS_MANAGER'],
  },
  {
    label: 'التقارير والتحليلات',
    to: '/reports',
    icon: <BarChart3 className="h-5 w-5" aria-hidden="true" />,
    roles: ['SUPER_ADMIN', 'OPERATIONS_MANAGER', 'ACCOUNTANT'],
  },
  {
    label: 'المستخدمون والأدوار',
    to: '/users',
    icon: <Users className="h-5 w-5" aria-hidden="true" />,
    roles: ['SUPER_ADMIN'],
  },
  {
    label: 'سجل التدقيق',
    to: '/audit-logs',
    icon: <ShieldCheck className="h-5 w-5" aria-hidden="true" />,
    roles: ['SUPER_ADMIN'],
  },
  {
    label: 'الإعدادات',
    to: '/settings',
    icon: <Settings className="h-5 w-5" aria-hidden="true" />,
    roles: ['SUPER_ADMIN'],
  },
];

const PAGE_TITLES: Record<string, string> = {
  '/': 'لوحة التحكم الرئيسية',
  '/orders': 'إدارة الطلبات',
  '/drivers': 'إدارة السائقين',
  '/finance': 'الإدارة المالية',
  '/reports': 'التقارير والتحليلات',
  '/users': 'إدارة المستخدمين والأدوار',
  '/audit-logs': 'سجل التدقيق والأمان',
  '/settings': 'إعدادات النظام',
};

export function AppLayout({ children }: { children: ReactNode }) {
  const { user, logout, hasRole } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const visibleNavItems = NAV_ITEMS.filter((item) => !item.roles || hasRole(item.roles));
  const currentTitle = PAGE_TITLES[location.pathname] ?? 'موفيكس للإدارة';
  const roleMeta = user ? ROLE_LABELS[user.role.code] : null;

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        setSidebarOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  async function handleLogout() {
    setLoggingOut(true);
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="flex min-h-screen bg-slatebg" dir="rtl">
      {/* Mobile / tablet backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 backdrop-blur-[1px] lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* RTL Sidebar (positioned on the right in RTL) */}
      <aside
        className={`fixed inset-y-0 right-0 z-40 flex w-72 flex-col border-l border-slate-200 bg-white transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
        aria-label="القائمة الجانبية"
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-100 px-5">
          <BrandLogo />
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
            aria-label="إغلاق القائمة الجانبية"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="التنقل الرئيسي">
          {visibleNavItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-movix-50 text-movix-700 ring-1 ring-inset ring-movix-200/70'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`
              }
            >
              <span className="flex items-center gap-3">
                {item.icon}
                <span>{item.label}</span>
              </span>
              {item.phaseBadge && (
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                  {item.phaseBadge}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-100 p-4">
          <div className="rounded-xl bg-slate-50 px-3.5 py-3 text-xs text-slate-600">
            <p className="font-semibold text-slate-800">المرحلة الثالثة (المالية والتقارير)</p>
            <p className="mt-1 leading-5 text-slate-500">
              الأرصدة، التسويات النقدية، إعدادات العمولات، والتقارير القابلة للتصدير.
            </p>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
              aria-label="فتح القائمة الجانبية"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-base font-bold text-slate-900 sm:text-lg">{currentTitle}</h1>
            </div>
          </div>

          {/* User Menu */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-right transition hover:bg-slate-50"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-movix-600 text-xs font-bold text-white">
                {user?.fullName?.trim().charAt(0) || 'م'}
              </div>
              <div className="hidden sm:block">
                <div className="text-xs font-bold text-slate-900">{user?.fullName}</div>
                <div className="text-[11px] text-slate-500">{roleMeta?.nameAr}</div>
              </div>
              <ChevronDown className="h-4 w-4 text-slate-400" aria-hidden="true" />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute left-0 mt-2 w-64 rounded-2xl border border-slate-200 bg-white p-2 shadow-lg"
              >
                <div className="border-b border-slate-100 px-3 py-2.5">
                  <p className="text-sm font-bold text-slate-900">{user?.fullName}</p>
                  <p className="mt-0.5 truncate text-xs text-slate-500" dir="ltr">
                    {user?.email}
                  </p>
                  {roleMeta && (
                    <span
                      className={`mt-2 inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${roleMeta.badgeClass}`}
                    >
                      {roleMeta.nameAr}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  role="menuitem"
                  onClick={handleLogout}
                  disabled={loggingOut}
                  className="mt-1 flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-rose-700 transition hover:bg-rose-50 disabled:opacity-60"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>{loggingOut ? 'جاري تسجيل الخروج...' : 'تسجيل الخروج'}</span>
                </button>
              </div>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
