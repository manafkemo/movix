import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, BarChart3, Download, RefreshCw } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { Spinner } from '../components/ui/Spinner';
import { useAuth } from '../context/AuthContext';
import { ApiError, apiRequest, downloadAuthenticatedCsv } from '../lib/api-client';
import {
  DriverPerformanceReport,
  FinancialReport,
  OperationalReport,
} from '../types/finance';

type ReportTab = 'operational' | 'financial' | 'drivers';

export function ReportsPage() {
  const { hasRole } = useAuth();
  const canViewFinancial = hasRole(['SUPER_ADMIN', 'ACCOUNTANT']);

  const [tab, setTab] = useState<ReportTab>('operational');
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [operational, setOperational] = useState<OperationalReport | null>(null);
  const [financial, setFinancial] = useState<FinancialReport | null>(null);
  const [driversReport, setDriversReport] = useState<DriverPerformanceReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const buildQuery = useCallback(() => {
    const params = new URLSearchParams({ period });
    if (dateFrom) params.set('dateFrom', dateFrom);
    if (dateTo) params.set('dateTo', dateTo);
    return params;
  }, [period, dateFrom, dateTo]);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    const qs = buildQuery().toString();
    try {
      const promises: Array<Promise<void>> = [
        apiRequest<OperationalReport>(`/reports/operational?${qs}`).then(setOperational),
        apiRequest<DriverPerformanceReport>(`/reports/drivers?${qs}`).then(setDriversReport),
      ];
      if (canViewFinancial) {
        promises.push(apiRequest<FinancialReport>(`/reports/financial?${qs}`).then(setFinancial));
      }
      await Promise.all(promises);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تحميل التقارير.');
    } finally {
      setLoading(false);
    }
  }, [buildQuery, canViewFinancial]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  async function handleExport() {
    setError(null);
    setExporting(true);
    try {
      const params = buildQuery();
      params.set('type', tab);
      await downloadAuthenticatedCsv(
        `/reports/export?${params.toString()}`,
        `movix-${tab}-report.csv`,
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تصدير ملف CSV.');
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900">التقارير والتحليلات</h2>
          <p className="text-sm text-slate-500">
            تقارير تشغيلية ومالية وأداء السائقين محسوبة مباشرة من قاعدة البيانات مع تصدير CSV متوافق
            مع Excel (UTF-8 BOM).
          </p>
        </div>

        <button
          type="button"
          onClick={handleExport}
          disabled={exporting || loading}
          className="btn-primary shrink-0"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span>{exporting ? 'جاري التصدير...' : 'تصدير CSV (Excel)'}</span>
        </button>
      </div>

      {/* Filters & Tabs */}
      <div className="card flex flex-col gap-4 p-4">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab('operational')}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === 'operational'
                ? 'bg-movix-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            التقرير التشغيلي
          </button>
          {canViewFinancial && (
            <button
              type="button"
              onClick={() => setTab('financial')}
              className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                tab === 'financial'
                  ? 'bg-movix-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              التقرير المالي
            </button>
          )}
          <button
            type="button"
            onClick={() => setTab('drivers')}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === 'drivers'
                ? 'bg-movix-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            أداء السائقين
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3 text-xs">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value as 'daily' | 'weekly' | 'monthly')}
            aria-label="نوع التجميع الزمني"
            className="input-field w-36 py-1.5 text-xs"
          >
            <option value="daily">يومي</option>
            <option value="weekly">أسبوعي</option>
            <option value="monthly">شهري</option>
          </select>

          <div className="flex items-center gap-1.5">
            <label htmlFor="r-from">من:</label>
            <input
              id="r-from"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="input-field py-1.5 text-xs"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <label htmlFor="r-to">إلى:</label>
            <input
              id="r-to"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="input-field py-1.5 text-xs"
            />
          </div>

          <button type="button" onClick={loadReports} className="btn-secondary py-1.5 text-xs">
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>تحديث</span>
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Report Content */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-3 py-16">
            <Spinner size="md" label="جاري تحميل التقرير..." />
            <p className="text-sm text-slate-500">جاري تجهيز بيانات التقرير...</p>
          </div>
        ) : tab === 'operational' ? (
          !operational || operational.series.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<BarChart3 className="h-6 w-6" aria-hidden="true" />}
                title="لا توجد بيانات تشغيلية ضمن الفترة المحددة"
                description="جرّب توسيع نطاق التاريخ أو تسجيل طلبات جديدة."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-right text-sm">
                <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">الفترة</th>
                    <th className="px-4 py-3">الإجمالي</th>
                    <th className="px-4 py-3">المكتملة</th>
                    <th className="px-4 py-3">الفاشلة</th>
                    <th className="px-4 py-3">الملغاة</th>
                    <th className="px-4 py-3">المرتجعة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {operational.series.map((row) => (
                    <tr key={row.period}>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800" dir="ltr">
                        {row.period}
                      </td>
                      <td className="px-4 py-3 font-bold text-slate-900">{row.total}</td>
                      <td className="px-4 py-3 text-emerald-700">{row.delivered}</td>
                      <td className="px-4 py-3 text-rose-700">{row.failed}</td>
                      <td className="px-4 py-3 text-slate-600">{row.cancelled}</td>
                      <td className="px-4 py-3 text-orange-700">{row.returned}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : tab === 'financial' && canViewFinancial ? (
          !financial || financial.series.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<BarChart3 className="h-6 w-6" aria-hidden="true" />}
                title="لا توجد بيانات مالية ضمن الفترة المحددة"
                description="تُحتسب الإيرادات والعمولات من الطلبات المكتملة فقط."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-right text-sm">
                <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">الفترة</th>
                    <th className="px-4 py-3">المكتملة</th>
                    <th className="px-4 py-3">الإيرادات ({financial.currency})</th>
                    <th className="px-4 py-3">عمولة الشركة ({financial.currency})</th>
                    <th className="px-4 py-3">أرباح السائقين ({financial.currency})</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {financial.series.map((row) => (
                    <tr key={row.period}>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-800" dir="ltr">
                        {row.period}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{row.deliveredCount}</td>
                      <td className="px-4 py-3 font-bold text-slate-900">
                        {row.revenue.toLocaleString('en-US')}
                      </td>
                      <td className="px-4 py-3 font-semibold text-emerald-700">
                        {row.companyCommission.toLocaleString('en-US')}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {row.driverCommission.toLocaleString('en-US')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : !driversReport || driversReport.items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<BarChart3 className="h-6 w-6" aria-hidden="true" />}
              title="لا توجد بيانات لأداء السائقين"
              description="أضف السائقين وعيّن لهم طلبات لعرض مؤشرات الأداء."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-right text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">السائق</th>
                  <th className="px-4 py-3">المعينة</th>
                  <th className="px-4 py-3">المكتملة</th>
                  <th className="px-4 py-3">الفاشلة</th>
                  <th className="px-4 py-3">نسبة النجاح</th>
                  <th className="px-4 py-3">الأرباح ({driversReport.currency})</th>
                  <th className="px-4 py-3">متوسط الإنجاز</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {driversReport.items.map((row) => (
                  <tr key={row.driver.id}>
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {row.driver.fullName}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{row.totalAssigned}</td>
                    <td className="px-4 py-3 text-emerald-700">{row.delivered}</td>
                    <td className="px-4 py-3 text-rose-700">{row.failed}</td>
                    <td className="px-4 py-3 font-semibold text-slate-800">{row.successRate}%</td>
                    <td className="px-4 py-3 text-slate-800">
                      {row.driverEarnings.toLocaleString('en-US')}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {row.avgCompletionMinutes !== null
                        ? `${row.avgCompletionMinutes} دقيقة`
                        : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
