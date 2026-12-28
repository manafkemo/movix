import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Banknote,
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock,
  RefreshCw,
  ShieldCheck,
  Truck,
  Users,
  Wallet,
  XCircle,
} from 'lucide-react';
import { Spinner } from '../components/ui/Spinner';
import { useAuth } from '../context/AuthContext';
import { ApiError, apiRequest } from '../lib/api-client';
import { ROLE_LABELS } from '../lib/constants';
import { FinanceSummary } from '../types/finance';
import { DashboardStats } from '../types/operations';

export function DashboardPage() {
  const { user, hasRole } = useAuth();
  const roleMeta = user ? ROLE_LABELS[user.role.code] : null;
  const isSuperAdmin = hasRole(['SUPER_ADMIN']);
  const canViewDrivers = hasRole(['SUPER_ADMIN', 'OPERATIONS_MANAGER', 'ORDER_ENTRY']);
  const canViewFinance = hasRole(['SUPER_ADMIN', 'ACCOUNTANT', 'OPERATIONS_MANAGER']);

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [finance, setFinance] = useState<FinanceSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const promises: Array<Promise<void>> = [
        apiRequest<DashboardStats>('/orders/stats').then(setStats),
      ];
      if (canViewFinance) {
        promises.push(apiRequest<FinanceSummary>('/finance/summary').then(setFinance));
      }
      await Promise.all(promises);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تحميل مؤشرات لوحة التحكم.');
    } finally {
      setLoading(false);
    }
  }, [canViewFinance]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const kpiCards = stats
    ? [
        {
          label: 'إجمالي الطلبات',
          value: stats.orders.total,
          icon: <ClipboardList className="h-5 w-5" aria-hidden="true" />,
          tone: 'bg-movix-50 text-movix-600',
        },
        {
          label: 'طلبات جديدة',
          value: stats.orders.new,
          icon: <Clock className="h-5 w-5" aria-hidden="true" />,
          tone: 'bg-sky-50 text-sky-600',
        },
        {
          label: 'قيد التنفيذ',
          value: stats.orders.inProgress,
          icon: <Truck className="h-5 w-5" aria-hidden="true" />,
          tone: 'bg-indigo-50 text-indigo-600',
        },
        {
          label: 'طلبات مكتملة',
          value: stats.orders.delivered,
          icon: <CheckCircle2 className="h-5 w-5" aria-hidden="true" />,
          tone: 'bg-emerald-50 text-emerald-600',
        },
        {
          label: 'ملغاة / فاشلة / مرتجعة',
          value: stats.orders.cancelled + stats.orders.failed + stats.orders.returned,
          icon: <XCircle className="h-5 w-5" aria-hidden="true" />,
          tone: 'bg-rose-50 text-rose-600',
        },
        {
          label: 'السائقون النشطون',
          value: `${stats.drivers.active} / ${stats.drivers.total}`,
          icon: <Users className="h-5 w-5" aria-hidden="true" />,
          tone: 'bg-amber-50 text-amber-600',
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <section className="card p-6 sm:p-7">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-xl font-bold text-slate-900">مرحباً، {user?.fullName}</h2>
              {roleMeta && (
                <span
                  className={`inline-flex rounded-full border px-3 py-0.5 text-xs font-semibold ${roleMeta.badgeClass}`}
                >
                  {roleMeta.nameAr}
                </span>
              )}
            </div>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
              جميع المؤشرات التشغيلية والمالية أدناه محسوبة مباشرة من قاعدة البيانات في الوقت
              الفعلي بدون أي أرقام وهمية.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link to="/orders" className="btn-primary">
              <ClipboardList className="h-4 w-4" aria-hidden="true" />
              <span>إدارة الطلبات</span>
            </Link>
            {canViewDrivers && (
              <Link to="/drivers" className="btn-secondary">
                <Truck className="h-4 w-4" aria-hidden="true" />
                <span>إدارة السائقين</span>
              </Link>
            )}
            {isSuperAdmin && (
              <Link to="/audit-logs" className="btn-secondary">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>سجل التدقيق</span>
              </Link>
            )}
          </div>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Real Operational Counts */}
      <section aria-label="إحصاءات العمليات الحقيقية">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-800">المؤشرات التشغيلية المباشرة</h3>
          <button
            type="button"
            onClick={loadStats}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200/60"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>تحديث</span>
          </button>
        </div>

        {loading ? (
          <div className="card flex flex-col items-center justify-center gap-3 py-14">
            <Spinner size="md" label="جاري تحميل الإحصاءات..." />
            <p className="text-sm text-slate-500">جاري جلب البيانات من الخادم...</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {kpiCards.map((kpi) => (
              <article key={kpi.label} className="card flex items-center justify-between p-5">
                <div>
                  <p className="text-xs font-semibold text-slate-500">{kpi.label}</p>
                  <p className="mt-2 text-2xl font-extrabold text-slate-900">{kpi.value}</p>
                </div>
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${kpi.tone}`}
                >
                  {kpi.icon}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Real Financial Summary (RBAC gated) */}
      {canViewFinance && !loading && finance && (
        <section aria-label="الملخص المالي المباشر">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-800">المؤشرات المالية المباشرة</h3>
            <Link to="/finance" className="text-xs font-semibold text-movix-700 hover:underline">
              عرض التفاصيل والتسويات
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <article className="card flex items-center justify-between p-5">
              <div>
                <p className="text-xs font-semibold text-slate-500">إجمالي إيرادات التوصيل</p>
                <p className="mt-2 text-xl font-extrabold text-slate-900">
                  {finance.totalRevenue.toLocaleString('en-US')} {finance.currency}
                </p>
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-movix-50 text-movix-600">
                <Banknote className="h-5 w-5" aria-hidden="true" />
              </div>
            </article>

            <article className="card flex items-center justify-between p-5">
              <div>
                <p className="text-xs font-semibold text-slate-500">إجمالي عمولة الشركة</p>
                <p className="mt-2 text-xl font-extrabold text-emerald-700">
                  {finance.totalCompanyCommission.toLocaleString('en-US')} {finance.currency}
                </p>
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <Building2 className="h-5 w-5" aria-hidden="true" />
              </div>
            </article>

            <article className="card flex items-center justify-between p-5">
              <div>
                <p className="text-xs font-semibold text-slate-500">أرصدة السائقين المستحقة</p>
                <p className="mt-2 text-xl font-extrabold text-rose-700">
                  {finance.totalOutstandingBalance.toLocaleString('en-US')} {finance.currency}
                </p>
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                <Wallet className="h-5 w-5" aria-hidden="true" />
              </div>
            </article>
          </div>
        </section>
      )}
    </div>
  );
}
