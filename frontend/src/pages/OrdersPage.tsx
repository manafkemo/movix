import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ClipboardList,
  Eye,
  Plus,
  RefreshCw,
  Search,
  Truck,
  X,
} from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { Spinner } from '../components/ui/Spinner';
import { useAuth } from '../context/AuthContext';
import { ApiError, apiRequest } from '../lib/api-client';
import {
  ALL_ORDER_STATUSES,
  ALL_PAYMENT_METHODS,
  ALL_PAYMENT_STATUSES,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from '../lib/constants';
import { PaginatedResponse } from '../types/auth';
import {
  DriverItem,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
} from '../types/operations';

const EMPTY_FORM = {
  customerName: '',
  customerPhone: '',
  customerNotes: '',
  storeName: '',
  storePhone: '',
  pickupAddress: '',
  deliveryAddress: '',
  deliveryInstructions: '',
  category: 'ملابس',
  deliveryFee: '1000',
  driverCommission: '700',
  companyCommission: '300',
  paymentMethod: 'CASH_ON_DELIVERY' as PaymentMethod,
  paymentStatus: 'PENDING' as PaymentStatus,
  assignedDriverId: '',
};

export function OrdersPage() {
  const { hasRole } = useAuth();
  const canCreate = hasRole(['SUPER_ADMIN', 'OPERATIONS_MANAGER', 'ORDER_ENTRY']);
  const canAssign = hasRole(['SUPER_ADMIN', 'OPERATIONS_MANAGER']);
  const canUpdateStatus = hasRole(['SUPER_ADMIN', 'OPERATIONS_MANAGER', 'ORDER_ENTRY']);
  const isOrderEntryOnly = hasRole(['ORDER_ENTRY']);

  const [data, setData] = useState<PaginatedResponse<OrderItem> | null>(null);
  const [drivers, setDrivers] = useState<DriverItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<OrderStatus | ''>('');
  const [driverFilter, setDriverFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [selectedOrder, setSelectedOrder] = useState<OrderItem | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [drawerError, setDrawerError] = useState<string | null>(null);

  const loadDrivers = useCallback(async () => {
    try {
      const response = await apiRequest<PaginatedResponse<DriverItem>>('/drivers?limit=100');
      setDrivers(response.items);
    } catch {
      // Accountant role does not have access to /drivers; ignore cleanly.
    }
  }, []);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({ page: String(page), limit: '20' });
    if (search.trim()) params.set('search', search.trim());
    if (statusFilter) params.set('status', statusFilter);
    if (driverFilter) params.set('driverId', driverFilter);
    if (dateFrom) params.set('dateFrom', dateFrom);
    if (dateTo) params.set('dateTo', dateTo);

    try {
      const response = await apiRequest<PaginatedResponse<OrderItem>>(
        `/orders?${params.toString()}`,
      );
      setData(response);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تحميل قائمة الطلبات.');
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter, driverFilter, dateFrom, dateTo]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    loadDrivers();
  }, [loadDrivers]);

  async function handleCreateOrder(event: FormEvent) {
    event.preventDefault();
    setFormError(null);

    const fee = Number(form.deliveryFee);
    const driverComm = Number(form.driverCommission);
    const companyComm = Number(form.companyCommission);

    if (Number.isNaN(fee) || Number.isNaN(driverComm) || Number.isNaN(companyComm)) {
      setFormError('يرجى إدخال قيم مالية صحيحة.');
      return;
    }

    if (driverComm + companyComm > fee + 0.001) {
      setFormError('مجموع عمولة السائق وعمولة الشركة لا يمكن أن يتجاوز رسوم التوصيل.');
      return;
    }

    setSaving(true);
    try {
      await apiRequest<OrderItem>('/orders', {
        method: 'POST',
        body: JSON.stringify({
          customerName: form.customerName.trim(),
          customerPhone: form.customerPhone.trim(),
          customerNotes: form.customerNotes.trim() || undefined,
          storeName: form.storeName.trim(),
          storePhone: form.storePhone.trim() || undefined,
          pickupAddress: form.pickupAddress.trim(),
          deliveryAddress: form.deliveryAddress.trim(),
          deliveryInstructions: form.deliveryInstructions.trim() || undefined,
          category: form.category.trim(),
          deliveryFee: fee,
          driverCommission: driverComm,
          companyCommission: companyComm,
          paymentMethod: form.paymentMethod,
          paymentStatus: form.paymentStatus,
          assignedDriverId: canAssign && form.assignedDriverId ? form.assignedDriverId : undefined,
        }),
      });
      setCreateOpen(false);
      setForm(EMPTY_FORM);
      setPage(1);
      await loadOrders();
      await loadDrivers();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'تعذر تسجيل الطلب.');
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(orderId: string, nextStatus: OrderStatus) {
    setDrawerError(null);
    setActionLoading(true);
    try {
      const updated = await apiRequest<OrderItem>(`/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      setSelectedOrder(updated);
      await loadOrders();
      await loadDrivers();
    } catch (err) {
      setDrawerError(err instanceof ApiError ? err.message : 'تعذر تحديث حالة الطلب.');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleAssignDriver(orderId: string, driverId: string) {
    setDrawerError(null);
    setActionLoading(true);
    try {
      const updated = await apiRequest<OrderItem>(`/orders/${orderId}/assign`, {
        method: 'PATCH',
        body: JSON.stringify({ driverId: driverId || null }),
      });
      setSelectedOrder(updated);
      await loadOrders();
      await loadDrivers();
    } catch (err) {
      setDrawerError(err instanceof ApiError ? err.message : 'تعذر تعيين السائق.');
    } finally {
      setActionLoading(false);
    }
  }

  const activeDrivers = drivers.filter((d) => d.isActive);
  const availableStatusOptions: OrderStatus[] = isOrderEntryOnly
    ? ['PENDING', 'CANCELLED']
    : ALL_ORDER_STATUSES;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900">إدارة الطلبات</h2>
          <p className="text-sm text-slate-500">
            تسجيل الطلبات المستلمة عبر واتساب يدوياً بالكامل (بدون ربط WhatsApp API)، البحث، التعيين،
            ومتابعة الحالة.
          </p>
        </div>

        {canCreate && (
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setCreateOpen(true);
            }}
            className="btn-primary"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>تسجيل طلب جديد</span>
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="card space-y-3 p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
          <div className="relative lg:col-span-2">
            <Search
              className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="بحث برقم الطلب، العميل، الهاتف، المتجر، أو السائق..."
              aria-label="بحث عن طلب"
              className="input-field pr-10"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as OrderStatus | '');
              setPage(1);
            }}
            aria-label="تصفية حسب حالة الطلب"
            className="input-field"
          >
            <option value="">جميع الحالات</option>
            {ALL_ORDER_STATUSES.map((st) => (
              <option key={st} value={st}>
                {ORDER_STATUS_LABELS[st].nameAr}
              </option>
            ))}
          </select>

          <select
            value={driverFilter}
            onChange={(e) => {
              setDriverFilter(e.target.value);
              setPage(1);
            }}
            aria-label="تصفية حسب السائق"
            className="input-field"
          >
            <option value="">جميع السائقين</option>
            {drivers.map((driver) => (
              <option key={driver.id} value={driver.id}>
                {driver.fullName}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <label htmlFor="date-from">من:</label>
            <input
              id="date-from"
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="input-field py-1.5 text-xs"
            />
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <label htmlFor="date-to">إلى:</label>
            <input
              id="date-to"
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="input-field py-1.5 text-xs"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setStatusFilter('');
              setDriverFilter('');
              setDateFrom('');
              setDateTo('');
              setPage(1);
            }}
            className="btn-secondary py-1.5 text-xs"
          >
            مسح التصفية
          </button>
          <button type="button" onClick={loadOrders} className="btn-secondary py-1.5 text-xs">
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

      {/* Orders table */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-3 py-16">
            <Spinner size="md" label="جاري تحميل الطلبات..." />
            <p className="text-sm text-slate-500">جاري تحميل الطلبات...</p>
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<ClipboardList className="h-7 w-7" aria-hidden="true" />}
              title="لا توجد طلبات مطابقة"
              description="سجّل الطلبات المستلمة عبر واتساب يدوياً من زر «تسجيل طلب جديد»."
              action={
                canCreate ? (
                  <button
                    type="button"
                    onClick={() => setCreateOpen(true)}
                    className="btn-primary"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>تسجيل أول طلب</span>
                  </button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-right text-sm">
                <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                  <tr>
                    <th scope="col" className="px-4 py-3.5">رقم الطلب</th>
                    <th scope="col" className="px-4 py-3.5">العميل</th>
                    <th scope="col" className="px-4 py-3.5">المتجر</th>
                    <th scope="col" className="px-4 py-3.5">الرسوم</th>
                    <th scope="col" className="px-4 py-3.5">السائق</th>
                    <th scope="col" className="px-4 py-3.5">الحالة</th>
                    <th scope="col" className="px-4 py-3.5">التاريخ</th>
                    <th scope="col" className="px-4 py-3.5">عرض</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {data.items.map((order) => {
                    const statusMeta = ORDER_STATUS_LABELS[order.status];
                    return (
                      <tr key={order.id} className="hover:bg-slate-50/70">
                        <td
                          className="whitespace-nowrap px-4 py-3.5 font-mono text-xs font-bold text-movix-700"
                          dir="ltr"
                        >
                          {order.orderCode}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-semibold text-slate-900">{order.customerName}</div>
                          <div className="text-xs text-slate-500" dir="ltr">
                            {order.customerPhone}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-medium text-slate-800">{order.storeName}</div>
                          <div className="text-xs text-slate-500">{order.category}</div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-xs font-semibold text-slate-800">
                          {order.deliveryFee.toLocaleString('en-US')} ر.ي
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-xs">
                          {order.assignedDriver ? (
                            <span className="inline-flex items-center gap-1 text-slate-800">
                              <Truck className="h-3.5 w-3.5 text-movix-600" aria-hidden="true" />
                              {order.assignedDriver.fullName}
                            </span>
                          ) : (
                            <span className="text-slate-400">غير معيّن</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusMeta.badgeClass}`}
                          >
                            {statusMeta.nameAr}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-500">
                          {new Date(order.createdAt).toLocaleDateString('ar-YE')}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <button
                            type="button"
                            onClick={() => {
                              setDrawerError(null);
                              setSelectedOrder(order);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-movix-700 hover:bg-movix-50"
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>التفاصيل</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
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

      {/* Create Order Modal (Manual WhatsApp Entry) */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-order-title"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 id="create-order-title" className="text-lg font-bold text-slate-900">
                  تسجيل طلب جديد يدوياً
                </h3>
                <p className="text-xs text-slate-500">
                  مخصص لإدخال الطلبات المستلمة عبر واتساب يدوياً من قِبل الموظف.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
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

            <form onSubmit={handleCreateOrder} className="space-y-5">
              {/* Customer */}
              <fieldset className="space-y-3 rounded-xl border border-slate-200 p-4">
                <legend className="px-2 text-xs font-bold text-slate-700">بيانات العميل</legend>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="o-cname" className="mb-1 block text-xs font-semibold text-slate-700">
                      اسم العميل *
                    </label>
                    <input
                      id="o-cname"
                      required
                      value={form.customerName}
                      onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label htmlFor="o-cphone" className="mb-1 block text-xs font-semibold text-slate-700">
                      هاتف العميل *
                    </label>
                    <input
                      id="o-cphone"
                      required
                      dir="ltr"
                      value={form.customerPhone}
                      onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
                      className="input-field text-left"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="o-cnotes" className="mb-1 block text-xs font-semibold text-slate-700">
                    ملاحظات إضافية عن العميل
                  </label>
                  <input
                    id="o-cnotes"
                    value={form.customerNotes}
                    onChange={(e) => setForm({ ...form, customerNotes: e.target.value })}
                    className="input-field"
                  />
                </div>
              </fieldset>

              {/* Store & Delivery */}
              <fieldset className="space-y-3 rounded-xl border border-slate-200 p-4">
                <legend className="px-2 text-xs font-bold text-slate-700">المتجر وعنوان التوصيل</legend>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="o-sname" className="mb-1 block text-xs font-semibold text-slate-700">
                      اسم المتجر *
                    </label>
                    <input
                      id="o-sname"
                      required
                      value={form.storeName}
                      onChange={(e) => setForm({ ...form, storeName: e.target.value })}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label htmlFor="o-sphone" className="mb-1 block text-xs font-semibold text-slate-700">
                      هاتف المتجر
                    </label>
                    <input
                      id="o-sphone"
                      dir="ltr"
                      value={form.storePhone}
                      onChange={(e) => setForm({ ...form, storePhone: e.target.value })}
                      className="input-field text-left"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="o-pickup" className="mb-1 block text-xs font-semibold text-slate-700">
                      عنوان الاستلام *
                    </label>
                    <input
                      id="o-pickup"
                      required
                      value={form.pickupAddress}
                      onChange={(e) => setForm({ ...form, pickupAddress: e.target.value })}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label htmlFor="o-delivery" className="mb-1 block text-xs font-semibold text-slate-700">
                      عنوان التوصيل *
                    </label>
                    <input
                      id="o-delivery"
                      required
                      value={form.deliveryAddress}
                      onChange={(e) => setForm({ ...form, deliveryAddress: e.target.value })}
                      className="input-field"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="o-cat" className="mb-1 block text-xs font-semibold text-slate-700">
                      فئة الطلب *
                    </label>
                    <input
                      id="o-cat"
                      required
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                      placeholder="ملابس، أحذية، عطور، طرد..."
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label htmlFor="o-inst" className="mb-1 block text-xs font-semibold text-slate-700">
                      تعليمات التوصيل
                    </label>
                    <input
                      id="o-inst"
                      value={form.deliveryInstructions}
                      onChange={(e) => setForm({ ...form, deliveryInstructions: e.target.value })}
                      className="input-field"
                    />
                  </div>
                </div>
              </fieldset>

              {/* Financials / Commissions */}
              <fieldset className="space-y-3 rounded-xl border border-slate-200 p-4">
                <legend className="px-2 text-xs font-bold text-slate-700">
                  الرسوم والعمولات (قابلة للتعديل لكل طلب)
                </legend>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor="o-fee" className="mb-1 block text-xs font-semibold text-slate-700">
                      رسوم التوصيل (ر.ي) *
                    </label>
                    <input
                      id="o-fee"
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      dir="ltr"
                      value={form.deliveryFee}
                      onChange={(e) => setForm({ ...form, deliveryFee: e.target.value })}
                      className="input-field text-left"
                    />
                  </div>
                  <div>
                    <label htmlFor="o-dcomm" className="mb-1 block text-xs font-semibold text-slate-700">
                      عمولة السائق (ر.ي) *
                    </label>
                    <input
                      id="o-dcomm"
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      dir="ltr"
                      value={form.driverCommission}
                      onChange={(e) => setForm({ ...form, driverCommission: e.target.value })}
                      className="input-field text-left"
                    />
                  </div>
                  <div>
                    <label htmlFor="o-ccomm" className="mb-1 block text-xs font-semibold text-slate-700">
                      عمولة الشركة (ر.ي) *
                    </label>
                    <input
                      id="o-ccomm"
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      dir="ltr"
                      value={form.companyCommission}
                      onChange={(e) => setForm({ ...form, companyCommission: e.target.value })}
                      className="input-field text-left"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor="o-pm" className="mb-1 block text-xs font-semibold text-slate-700">
                      طريقة الدفع
                    </label>
                    <select
                      id="o-pm"
                      value={form.paymentMethod}
                      onChange={(e) =>
                        setForm({ ...form, paymentMethod: e.target.value as PaymentMethod })
                      }
                      className="input-field"
                    >
                      {ALL_PAYMENT_METHODS.map((pm) => (
                        <option key={pm} value={pm}>
                          {PAYMENT_METHOD_LABELS[pm]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="o-ps" className="mb-1 block text-xs font-semibold text-slate-700">
                      حالة الدفع
                    </label>
                    <select
                      id="o-ps"
                      value={form.paymentStatus}
                      onChange={(e) =>
                        setForm({ ...form, paymentStatus: e.target.value as PaymentStatus })
                      }
                      className="input-field"
                    >
                      {ALL_PAYMENT_STATUSES.map((ps) => (
                        <option key={ps} value={ps}>
                          {PAYMENT_STATUS_LABELS[ps]}
                        </option>
                      ))}
                    </select>
                  </div>
                  {canAssign && (
                    <div>
                      <label
                        htmlFor="o-driver"
                        className="mb-1 block text-xs font-semibold text-slate-700"
                      >
                        تعيين سائق (اختياري)
                      </label>
                      <select
                        id="o-driver"
                        value={form.assignedDriverId}
                        onChange={(e) => setForm({ ...form, assignedDriverId: e.target.value })}
                        className="input-field"
                      >
                        <option value="">بدون تعيين الآن</option>
                        {activeDrivers.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.fullName} (نشط: {d.workload.activeOrders})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              </fieldset>

              <div className="flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="btn-secondary"
                >
                  إلغاء
                </button>
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? 'جاري التسجيل...' : 'حفظ الطلب'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Order Details Drawer */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="order-drawer-title"
          dir="rtl"
        >
          <div className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h3 id="order-drawer-title" className="text-base font-bold text-slate-900">
                  تفاصيل الطلب
                </h3>
                <p className="font-mono text-xs font-semibold text-movix-700" dir="ltr">
                  {selectedOrder.orderCode}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                aria-label="إغلاق التفاصيل"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-6 text-sm">
              {drawerError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
                >
                  {drawerError}
                </div>
              )}

              {/* Status badge + quick update */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-600">الحالة الحالية</span>
                  <span
                    className={`inline-flex rounded-full border px-3 py-0.5 text-xs font-semibold ${ORDER_STATUS_LABELS[selectedOrder.status].badgeClass}`}
                  >
                    {ORDER_STATUS_LABELS[selectedOrder.status].nameAr}
                  </span>
                </div>
                {canUpdateStatus && (
                  <div className="mt-3">
                    <label htmlFor="drawer-status" className="mb-1 block text-xs text-slate-600">
                      تحديث الحالة:
                    </label>
                    <select
                      id="drawer-status"
                      disabled={actionLoading}
                      value={selectedOrder.status}
                      onChange={(e) =>
                        handleStatusChange(selectedOrder.id, e.target.value as OrderStatus)
                      }
                      className="input-field py-2 text-xs"
                    >
                      {!availableStatusOptions.includes(selectedOrder.status) && (
                        <option value={selectedOrder.status}>
                          {ORDER_STATUS_LABELS[selectedOrder.status].nameAr}
                        </option>
                      )}
                      {availableStatusOptions.map((st) => (
                        <option key={st} value={st}>
                          {ORDER_STATUS_LABELS[st].nameAr}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Driver assignment */}
              <div className="rounded-xl border border-slate-200 p-4">
                <h4 className="mb-2 text-xs font-bold text-slate-700">السائق المعيّن</h4>
                {canAssign ? (
                  <select
                    aria-label="تعيين أو إعادة تعيين سائق"
                    disabled={actionLoading}
                    value={selectedOrder.assignedDriverId || ''}
                    onChange={(e) => handleAssignDriver(selectedOrder.id, e.target.value)}
                    className="input-field py-2 text-xs"
                  >
                    <option value="">غير معيّن (إلغاء التعيين)</option>
                    {activeDrivers.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.fullName} — {d.phone} (نشط: {d.workload.activeOrders})
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="text-slate-700">
                    {selectedOrder.assignedDriver?.fullName || 'غير معيّن'}
                  </p>
                )}
              </div>

              {/* Customer & Store info */}
              <div className="space-y-2 rounded-xl border border-slate-200 p-4">
                <h4 className="text-xs font-bold text-slate-700">العميل والمتجر</h4>
                <dl className="space-y-1.5 text-xs">
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">العميل:</dt>
                    <dd className="font-semibold text-slate-900">{selectedOrder.customerName}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">هاتف العميل:</dt>
                    <dd className="font-medium text-slate-800" dir="ltr">
                      {selectedOrder.customerPhone}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">المتجر:</dt>
                    <dd className="font-semibold text-slate-900">{selectedOrder.storeName}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">الفئة:</dt>
                    <dd className="text-slate-800">{selectedOrder.category}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">الاستلام:</dt>
                    <dd className="text-left text-slate-800">{selectedOrder.pickupAddress}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">التوصيل:</dt>
                    <dd className="text-left text-slate-800">{selectedOrder.deliveryAddress}</dd>
                  </div>
                  {selectedOrder.deliveryInstructions && (
                    <div className="border-t border-slate-100 pt-2">
                      <dt className="text-slate-500">تعليمات التوصيل:</dt>
                      <dd className="mt-0.5 text-slate-800">{selectedOrder.deliveryInstructions}</dd>
                    </div>
                  )}
                </dl>
              </div>

              {/* Financial breakdown */}
              <div className="space-y-2 rounded-xl border border-slate-200 p-4">
                <h4 className="text-xs font-bold text-slate-700">الرسوم والعمولات</h4>
                <dl className="space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-slate-500">رسوم التوصيل:</dt>
                    <dd className="font-bold text-slate-900">
                      {selectedOrder.deliveryFee.toLocaleString('en-US')} ر.ي
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">عمولة السائق:</dt>
                    <dd className="font-semibold text-slate-800">
                      {selectedOrder.driverCommission.toLocaleString('en-US')} ر.ي
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">عمولة الشركة:</dt>
                    <dd className="font-semibold text-slate-800">
                      {selectedOrder.companyCommission.toLocaleString('en-US')} ر.ي
                    </dd>
                  </div>
                  <div className="flex justify-between border-t border-slate-100 pt-1.5">
                    <dt className="text-slate-500">طريقة الدفع:</dt>
                    <dd className="text-slate-800">
                      {PAYMENT_METHOD_LABELS[selectedOrder.paymentMethod]}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-500">حالة الدفع:</dt>
                    <dd className="text-slate-800">
                      {PAYMENT_STATUS_LABELS[selectedOrder.paymentStatus]}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Meta */}
              <div className="text-[11px] text-slate-500">
                <p>أُنشئ بواسطة: {selectedOrder.createdBy.fullName}</p>
                <p>تاريخ الإنشاء: {new Date(selectedOrder.createdAt).toLocaleString('ar-YE')}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
