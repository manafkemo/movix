import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, RefreshCw, ShieldCheck } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { Spinner } from '../components/ui/Spinner';
import { ApiError, apiRequest } from '../lib/api-client';
import { AUDIT_ACTION_LABELS } from '../lib/constants';
import { AuditAction, AuditLogItem, PaginatedResponse } from '../types/auth';

const AUDIT_ACTIONS = Object.keys(AUDIT_ACTION_LABELS) as AuditAction[];

export function AuditLogsPage() {
  const [data, setData] = useState<PaginatedResponse<AuditLogItem> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionFilter, setActionFilter] = useState<AuditAction | ''>('');
  const [page, setPage] = useState(1);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({ page: String(page), limit: '20' });
    if (actionFilter) params.set('action', actionFilter);

    try {
      const response = await apiRequest<PaginatedResponse<AuditLogItem>>(
        `/audit-logs?${params.toString()}`,
      );
      setData(response);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تحميل سجل التدقيق.');
    } finally {
      setLoading(false);
    }
  }, [actionFilter, page]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900">سجل التدقيق والأمان</h2>
          <p className="text-sm text-slate-500">
            سجل زمني غير قابل للتعديل لعمليات تسجيل الدخول والتغييرات الإدارية الحساسة.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <select
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value as AuditAction | '');
              setPage(1);
            }}
            aria-label="تصفية حسب نوع الحدث"
            className="input-field w-52"
          >
            <option value="">جميع الأحداث</option>
            {AUDIT_ACTIONS.map((action) => (
              <option key={action} value={action}>
                {AUDIT_ACTION_LABELS[action]}
              </option>
            ))}
          </select>

          <button type="button" onClick={loadLogs} className="btn-secondary shrink-0">
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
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

      <div className="card overflow-hidden">
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-3 py-16">
            <Spinner size="md" label="جاري تحميل سجل التدقيق..." />
            <p className="text-sm text-slate-500">جاري تحميل السجلات...</p>
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<ShieldCheck className="h-7 w-7" aria-hidden="true" />}
              title="لا توجد أحداث مسجلة"
              description="ستظهر عمليات تسجيل الدخول وتعديلات المستخدمين والأدوار هنا تلقائياً."
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-right text-sm">
                <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th scope="col" className="px-5 py-3.5">الوقت</th>
                    <th scope="col" className="px-5 py-3.5">الحدث</th>
                    <th scope="col" className="px-5 py-3.5">المنفذ</th>
                    <th scope="col" className="px-5 py-3.5">الوصف</th>
                    <th scope="col" className="px-5 py-3.5">عنوان IP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {data.items.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-5 py-3.5 text-xs text-slate-500">
                        {new Date(log.createdAt).toLocaleString('ar-YE')}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                          {AUDIT_ACTION_LABELS[log.action]}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-xs">
                        {log.actor ? (
                          <div>
                            <div className="font-semibold text-slate-900">{log.actor.fullName}</div>
                            <div className="text-slate-500" dir="ltr">
                              {log.actor.email}
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400">غير مصادق</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-slate-700">{log.summary}</td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-xs text-slate-500" dir="ltr">
                        {log.ipAddress || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {data.pagination.totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs text-slate-600">
                <span>
                  صفحة {data.pagination.page} من {data.pagination.totalPages} (إجمالي{' '}
                  {data.pagination.total})
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    السابق
                  </button>
                  <button
                    type="button"
                    disabled={page >= data.pagination.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    التالي
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
