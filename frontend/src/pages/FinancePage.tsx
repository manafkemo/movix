import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Banknote,
  Building2,
  CheckCircle2,
  Plus,
  RefreshCw,
  Truck,
  Wallet,
  X,
} from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { Spinner } from '../components/ui/Spinner';
import { useAuth } from '../context/AuthContext';
import { ApiError, apiRequest } from '../lib/api-client';
import { PaginatedResponse } from '../types/auth';
import {
  DriverBalanceItem,
  DriverBalancesResponse,
  FinanceSummary,
  SettlementItem,
} from '../types/finance';

export function FinancePage() {
  const { hasRole } = useAuth();
  const canRecord = hasRole(['SUPER_ADMIN', 'ACCOUNTANT']);

  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [balances, setBalances] = useState<DriverBalanceItem[]>([]);
  const [settlements, setSettlements] = useState<PaginatedResponse<SettlementItem> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedDriverId, setSelectedDriverId] = useState('');
  const [amountSubmitted, setAmountSubmitted] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const currency = summary?.currency ?? 'YER';

  const loadFinance = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [summaryRes, balancesRes, settlementsRes] = await Promise.all([
        apiRequest<FinanceSummary>('/finance/summary'),
        apiRequest<DriverBalancesResponse>('/finance/drivers'),
        apiRequest<PaginatedResponse<SettlementItem>>('/finance/settlements?limit=25'),
      ]);
      setSummary(summaryRes);
      setBalances(balancesRes.items);
      setSettlements(settlementsRes);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تحميل البيانات المالية.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFinance();
  }, [loadFinance]);

  function openSettlementModal(driver?: DriverBalanceItem) {
    setFormError(null);
    setSuccess(null);
    if (driver) {
      setSelectedDriverId(driver.driver.id);
      setAmountSubmitted(driver.outstandingBalance > 0 ? String(driver.outstandingBalance) : '');
    } else {
      setSelectedDriverId(balances[0]?.driver.id ?? '');
      setAmountSubmitted('');
    }
    setNotes('');
    setModalOpen(true);
  }

  async function handleRecordSettlement(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    const amount = Number(amountSubmitted);
    if (!selectedDriverId) {
      setFormError('يرجى اختيار السائق.');
      return;
    }
    if (Number.isNaN(amount) || amount <= 0) {
      setFormError('المبلغ المسلّم يجب أن يكون أكبر من صفر.');
      return;
    }

    setSaving(true);
    try {
      await apiRequest<SettlementItem>('/finance/settlements', {
        method: 'POST',
        body: JSON.stringify({
          driverId: selectedDriverId,
          amountSubmitted: amount,
          notes: notes.trim() || undefined,
        }),
      });
      setModalOpen(false);
      setSuccess('تم تسجيل التسوية النقدية بنجاح وتحديث الأرصدة.');
      await loadFinance();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'تعذر تسجيل التسوية.');
    } finally {
      setSaving(false);
    }
  }

  const selectedBalance = balances.find((b) => b.driver.id === selectedDriverId);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900">الإدارة المالية والتسويات</h2>
          <p className="text-sm text-slate-500">
            إيرادات التوصيل المكتمل، أرصدة السائقين المحسوبة من الطلبات، وسجل التسويات النقدية.
          </p>
        </div>

        <div className="flex gap-2.5">
          <button type="button" onClick={loadFinance} className="btn-secondary">
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>تحديث</span>
          </button>
          {canRecord && (
            <button
              type="button"
              onClick={() => openSettlementModal()}
              disabled={balances.length === 0}
              className="btn-primary"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>تسجيل تسوية نقدية</span>
            </button>
          )}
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

      {success && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{success}</span>
        </div>
      )}

      {loading ? (
        <div className="card flex flex-col items-center justify-center gap-3 py-16">
          <Spinner size="md" label="جاري تحميل البيانات المالية..." />
          <p className="text-sm text-slate-500">جاري حساب الأرصدة والإيرادات...</p>
        </div>
      ) : (
        <>
          {/* Summary cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <article className="card flex items-center justify-between p-5">
              <div>
                <p className="text-xs font-semibold text-slate-500">إجمالي إيرادات التوصيل</p>
                <p className="mt-2 text-xl font-extrabold text-slate-900">
                  {(summary?.totalRevenue ?? 0).toLocaleString('en-US')} {currency}
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  من {summary?.deliveredOrders ?? 0} طلب مكتمل
                </p>
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-movix-50 text-movix-600">
                <Banknote className="h-5 w-5" aria-hidden="true" />
              </div>
            </article>

            <article className="card flex items-center justify-between p-5">
              <div>
                <p className="text-xs font-semibold text-slate-500">عمولة الشركة</p>
                <p className="mt-2 text-xl font-extrabold text-emerald-700">
                  {(summary?.totalCompanyCommission ?? 0).toLocaleString('en-US')} {currency}
                </p>
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <Building2 className="h-5 w-5" aria-hidden="true" />
              </div>
            </article>

            <article className="card flex items-center justify-between p-5">
              <div>
                <p className="text-xs font-semibold text-slate-500">أرباح السائقين</p>
                <p className="mt-2 text-xl font-extrabold text-slate-900">
                  {(summary?.totalDriverCommission ?? 0).toLocaleString('en-US')} {currency}
                </p>
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <Truck className="h-5 w-5" aria-hidden="true" />
              </div>
            </article>

            <article className="card flex items-center justify-between p-5">
              <div>
                <p className="text-xs font-semibold text-slate-500">الأرصدة المستحقة للشركة</p>
                <p className="mt-2 text-xl font-extrabold text-rose-700">
                  {(summary?.totalOutstandingBalance ?? 0).toLocaleString('en-US')} {currency}
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  تم تسليم {(summary?.totalSubmitted ?? 0).toLocaleString('en-US')} {currency}
                </p>
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                <Wallet className="h-5 w-5" aria-hidden="true" />
              </div>
            </article>
          </div>

          {/* Driver Balances Table */}
          <section className="card overflow-hidden">
            <div className="border-b border-slate-100 px-5 py-4">
              <h3 className="text-sm font-bold text-slate-900">أرصدة السائقين</h3>
            </div>
            {balances.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<Truck className="h-6 w-6" aria-hidden="true" />}
                  title="لا يوجد سائقون بعد"
                  description="أضف السائقين والطلبات المكتملة لعرض الأرصدة المالية هنا."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-right text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                    <tr>
                      <th scope="col" className="px-4 py-3">السائق</th>
                      <th scope="col" className="px-4 py-3">المكتملة</th>
                      <th scope="col" className="px-4 py-3">المحصّل نقداً</th>
                      <th scope="col" className="px-4 py-3">عمولة السائق</th>
                      <th scope="col" className="px-4 py-3">المسلّم للشركة</th>
                      <th scope="col" className="px-4 py-3">الرصيد المتبقي</th>
                      {canRecord && <th scope="col" className="px-4 py-3">إجراء</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {balances.map((row) => (
                      <tr key={row.driver.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">{row.driver.fullName}</div>
                          <div className="text-xs text-slate-500" dir="ltr">
                            {row.driver.phone}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-700">{row.totalDeliveries}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs font-medium text-slate-800">
                          {row.totalFeesCollected.toLocaleString('en-US')} {currency}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs font-medium text-emerald-700">
                          {row.totalDriverCommission.toLocaleString('en-US')} {currency}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs font-medium text-slate-700">
                          {row.totalSubmitted.toLocaleString('en-US')} {currency}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs font-bold">
                          <span
                            className={
                              row.outstandingBalance > 0
                                ? 'text-rose-700'
                                : row.outstandingBalance < 0
                                  ? 'text-emerald-700'
                                  : 'text-slate-600'
                            }
                          >
                            {row.outstandingBalance.toLocaleString('en-US')} {currency}
                          </span>
                        </td>
                        {canRecord && (
                          <td className="whitespace-nowrap px-4 py-3">
                            <button
                              type="button"
                              onClick={() => openSettlementModal(row)}
                              className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-movix-700 hover:bg-movix-50"
                            >
                              تسجيل تسوية
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Settlements History */}
          <section className="card overflow-hidden">
            <div className="border-b border-slate-100 px-5 py-4">
              <h3 className="text-sm font-bold text-slate-900">سجل التسويات النقدية</h3>
            </div>
            {!settlements || settlements.items.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<Wallet className="h-6 w-6" aria-hidden="true" />}
                  title="لا توجد تسويات مسجلة بعد"
                  description="عند استلام مبالغ نقدية من السائقين، ستظهر جميع التسويات هنا مع اللقطات المالية."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-right text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                    <tr>
                      <th scope="col" className="px-4 py-3">التاريخ</th>
                      <th scope="col" className="px-4 py-3">السائق</th>
                      <th scope="col" className="px-4 py-3">المبلغ المسلّم</th>
                      <th scope="col" className="px-4 py-3">الرصيد بعد التسوية</th>
                      <th scope="col" className="px-4 py-3">المسجّل بواسطة</th>
                      <th scope="col" className="px-4 py-3">ملاحظات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {settlements.items.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                          {new Date(item.settlementDate).toLocaleString('ar-YE')}
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-900">
                          {item.driver.fullName}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs font-bold text-emerald-700">
                          {item.amountSubmitted.toLocaleString('en-US')} {currency}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs font-medium text-slate-700">
                          {item.remainingBalance.toLocaleString('en-US')} {currency}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                          {item.recordedBy.fullName}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500">{item.notes || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {/* Record Settlement Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="settlement-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 id="settlement-modal-title" className="text-lg font-bold text-slate-900">
                تسجيل تسوية نقدية للسائق
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                aria-label="إغلاق"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <div
                role="alert"
                className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
              >
                {formError}
              </div>
            )}

            <form onSubmit={handleRecordSettlement} className="space-y-4">
              <div>
                <label htmlFor="st-driver" className="mb-1 block text-sm font-semibold text-slate-700">
                  السائق
                </label>
                <select
                  id="st-driver"
                  required
                  value={selectedDriverId}
                  onChange={(e) => setSelectedDriverId(e.target.value)}
                  className="input-field"
                >
                  {balances.map((b) => (
                    <option key={b.driver.id} value={b.driver.id}>
                      {b.driver.fullName} (المتبقي: {b.outstandingBalance} {currency})
                    </option>
                  ))}
                </select>
              </div>

              {selectedBalance && (
                <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-600 space-y-1">
                  <div className="flex justify-between">
                    <span>المحصّل نقداً:</span>
                    <span className="font-semibold">
                      {selectedBalance.totalFeesCollected.toLocaleString('en-US')} {currency}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>عمولة السائق:</span>
                    <span className="font-semibold text-emerald-700">
                      {selectedBalance.totalDriverCommission.toLocaleString('en-US')} {currency}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>الرصيد المتبقي حالياً:</span>
                    <span className="font-bold text-rose-700">
                      {selectedBalance.outstandingBalance.toLocaleString('en-US')} {currency}
                    </span>
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="st-amount" className="mb-1 block text-sm font-semibold text-slate-700">
                  المبلغ المسلّم للشركة ({currency})
                </label>
                <input
                  id="st-amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  required
                  dir="ltr"
                  value={amountSubmitted}
                  onChange={(e) => setAmountSubmitted(e.target.value)}
                  className="input-field text-left"
                />
              </div>

              <div>
                <label htmlFor="st-notes" className="mb-1 block text-sm font-semibold text-slate-700">
                  ملاحظات (اختياري)
                </label>
                <textarea
                  id="st-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="input-field"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="btn-secondary"
                >
                  إلغاء
                </button>
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? 'جاري التسجيل...' : 'حفظ التسوية'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
