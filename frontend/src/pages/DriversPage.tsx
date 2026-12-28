import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Truck,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { Spinner } from '../components/ui/Spinner';
import { useAuth } from '../context/AuthContext';
import { ApiError, apiRequest } from '../lib/api-client';
import { ALL_DRIVER_STATUSES, DRIVER_EMPLOYMENT_LABELS } from '../lib/constants';
import { PaginatedResponse } from '../types/auth';
import { DriverEmploymentStatus, DriverItem } from '../types/operations';

export function DriversPage() {
  const { hasRole } = useAuth();
  const canManage = hasRole(['SUPER_ADMIN', 'OPERATIONS_MANAGER']);

  const [data, setData] = useState<PaginatedResponse<DriverItem> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<DriverEmploymentStatus | ''>('');
  const [activeFilter, setActiveFilter] = useState<'' | 'true' | 'false'>('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingDriver, setEditingDriver] = useState<DriverItem | null>(null);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [employmentStatus, setEmploymentStatus] = useState<DriverEmploymentStatus>('ACTIVE');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadDrivers = useCallback(async () => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (statusFilter) params.set('employmentStatus', statusFilter);
    if (activeFilter) params.set('isActive', activeFilter);

    try {
      const response = await apiRequest<PaginatedResponse<DriverItem>>(
        `/drivers?${params.toString()}`,
      );
      setData(response);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تحميل قائمة السائقين.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, activeFilter]);

  useEffect(() => {
    loadDrivers();
  }, [loadDrivers]);

  function openCreateModal() {
    setEditingDriver(null);
    setFullName('');
    setPhone('');
    setEmploymentStatus('ACTIVE');
    setNotes('');
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(driver: DriverItem) {
    setEditingDriver(driver);
    setFullName(driver.fullName);
    setPhone(driver.phone);
    setEmploymentStatus(driver.employmentStatus);
    setNotes(driver.notes || '');
    setFormError(null);
    setModalOpen(true);
  }

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const payload = {
        fullName: fullName.trim(),
        phone: phone.trim(),
        employmentStatus,
        notes: notes.trim() || undefined,
      };

      if (editingDriver) {
        await apiRequest<DriverItem>(`/drivers/${editingDriver.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest<DriverItem>('/drivers', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }

      setModalOpen(false);
      await loadDrivers();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'تعذر حفظ بيانات السائق.');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(driver: DriverItem) {
    setError(null);
    try {
      await apiRequest<DriverItem>(`/drivers/${driver.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !driver.isActive }),
      });
      await loadDrivers();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تحديث حالة السائق.');
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900">إدارة السائقين</h2>
          <p className="text-sm text-slate-500">
            سجلات السائقين، حالة التفعيل، وحمل العمل الحالي (الطلبات النشطة والإجمالية).
          </p>
        </div>

        {canManage && (
          <button type="button" onClick={openCreateModal} className="btn-primary">
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>إضافة سائق جديد</span>
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="card flex flex-col gap-3 p-4 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث باسم السائق أو رقم الهاتف..."
            aria-label="بحث عن سائق"
            className="input-field pr-10"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as DriverEmploymentStatus | '')}
          aria-label="تصفية حسب الحالة الوظيفية"
          className="input-field md:w-44"
        >
          <option value="">كل الحالات الوظيفية</option>
          {ALL_DRIVER_STATUSES.map((st) => (
            <option key={st} value={st}>
              {DRIVER_EMPLOYMENT_LABELS[st].nameAr}
            </option>
          ))}
        </select>

        <select
          value={activeFilter}
          onChange={(e) => setActiveFilter(e.target.value as '' | 'true' | 'false')}
          aria-label="تصفية حسب التفعيل"
          className="input-field md:w-36"
        >
          <option value="">الكل</option>
          <option value="true">نشط</option>
          <option value="false">معطّل</option>
        </select>

        <button type="button" onClick={loadDrivers} className="btn-secondary shrink-0">
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          <span>تحديث</span>
        </button>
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

      {/* Table */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-3 py-16">
            <Spinner size="md" label="جاري تحميل السائقين..." />
            <p className="text-sm text-slate-500">جاري تحميل قائمة السائقين...</p>
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Truck className="h-7 w-7" aria-hidden="true" />}
              title="لا يوجد سائقون مسجلون"
              description="أضف السائقين لتتمكن من تعيين الطلبات ومتابعة حمل العمل اليومي."
              action={
                canManage ? (
                  <button type="button" onClick={openCreateModal} className="btn-primary">
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>إضافة أول سائق</span>
                  </button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-right text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th scope="col" className="px-5 py-3.5">الاسم الكامل</th>
                  <th scope="col" className="px-5 py-3.5">رقم الهاتف</th>
                  <th scope="col" className="px-5 py-3.5">الحالة الوظيفية</th>
                  <th scope="col" className="px-5 py-3.5">الطلبات النشطة</th>
                  <th scope="col" className="px-5 py-3.5">إجمالي الطلبات</th>
                  <th scope="col" className="px-5 py-3.5">التفعيل</th>
                  {canManage && <th scope="col" className="px-5 py-3.5">إجراءات</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {data.items.map((driver) => {
                  const statusMeta = DRIVER_EMPLOYMENT_LABELS[driver.employmentStatus];
                  return (
                    <tr key={driver.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-slate-900">{driver.fullName}</div>
                        {driver.notes && (
                          <div className="mt-0.5 line-clamp-1 text-xs text-slate-500">
                            {driver.notes}
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-slate-600" dir="ltr">
                        {driver.phone}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.nameAr}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            driver.workload.activeOrders > 0
                              ? 'bg-movix-50 text-movix-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {driver.workload.activeOrders}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 font-medium text-slate-700">
                        {driver.workload.totalOrders}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            driver.isActive
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              driver.isActive ? 'bg-emerald-500' : 'bg-slate-400'
                            }`}
                          />
                          {driver.isActive ? 'مفعّل' : 'معطّل'}
                        </span>
                      </td>
                      {canManage && (
                        <td className="whitespace-nowrap px-5 py-3.5">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditModal(driver)}
                              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-movix-700 hover:bg-movix-50"
                            >
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>تعديل</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleActive(driver)}
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                                driver.isActive
                                  ? 'text-rose-700 hover:bg-rose-50'
                                  : 'text-emerald-700 hover:bg-emerald-50'
                              }`}
                            >
                              {driver.isActive ? (
                                <>
                                  <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>تعطيل</span>
                                </>
                              ) : (
                                <>
                                  <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>تفعيل</span>
                                </>
                              )}
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="driver-modal-title"
        >
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-5 flex items-center justify-between">
              <h3 id="driver-modal-title" className="text-lg font-bold text-slate-900">
                {editingDriver ? 'تعديل بيانات السائق' : 'إضافة سائق جديد'}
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

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label htmlFor="d-name" className="mb-1 block text-sm font-semibold text-slate-700">
                  الاسم الكامل
                </label>
                <input
                  id="d-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="input-field"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="d-phone" className="mb-1 block text-sm font-semibold text-slate-700">
                    رقم الهاتف
                  </label>
                  <input
                    id="d-phone"
                    type="tel"
                    required
                    dir="ltr"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="input-field text-left"
                  />
                </div>
                <div>
                  <label htmlFor="d-status" className="mb-1 block text-sm font-semibold text-slate-700">
                    الحالة الوظيفية
                  </label>
                  <select
                    id="d-status"
                    value={employmentStatus}
                    onChange={(e) =>
                      setEmploymentStatus(e.target.value as DriverEmploymentStatus)
                    }
                    className="input-field"
                  >
                    {ALL_DRIVER_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {DRIVER_EMPLOYMENT_LABELS[st].nameAr}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="d-notes" className="mb-1 block text-sm font-semibold text-slate-700">
                  ملاحظات (اختياري)
                </label>
                <textarea
                  id="d-notes"
                  rows={3}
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
                  {saving ? 'جاري الحفظ...' : editingDriver ? 'حفظ التعديلات' : 'إضافة السائق'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
