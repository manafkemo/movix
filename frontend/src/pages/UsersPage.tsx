import { FormEvent, useCallback, useEffect, useState } from 'react';
import { AlertCircle, Plus, RefreshCw, Search, UserCheck, Users, UserX, X } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';
import { Spinner } from '../components/ui/Spinner';
import { useAuth } from '../context/AuthContext';
import { ApiError, apiRequest } from '../lib/api-client';
import { ALL_MANAGEMENT_ROLES, ROLE_LABELS } from '../lib/constants';
import { PaginatedResponse, RoleCode, UserProfile } from '../types/auth';

export function UsersPage() {
  const { user: currentUser } = useAuth();
  const [data, setData] = useState<PaginatedResponse<UserProfile> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleCode | ''>('');
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [roleCode, setRoleCode] = useState<RoleCode>('ORDER_ENTRY');

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (roleFilter) params.set('roleCode', roleFilter);

    try {
      const response = await apiRequest<PaginatedResponse<UserProfile>>(
        `/users?${params.toString()}`,
      );
      setData(response);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تحميل قائمة المستخدمين.');
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  async function handleCreateUser(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (password.length < 10) {
      setFormError('كلمة المرور يجب أن تكون 10 أحرف على الأقل.');
      return;
    }

    setSaving(true);
    try {
      await apiRequest<UserProfile>('/users', {
        method: 'POST',
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim() || undefined,
          password,
          roleCode,
        }),
      });
      setModalOpen(false);
      setFullName('');
      setEmail('');
      setPhone('');
      setPassword('');
      setRoleCode('ORDER_ENTRY');
      await loadUsers();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'تعذر إنشاء الحساب.');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleStatus(target: UserProfile) {
    setError(null);
    try {
      await apiRequest<UserProfile>(`/users/${target.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !target.isActive }),
      });
      await loadUsers();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تحديث حالة الحساب.');
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900">حسابات الموظفين والأدوار</h2>
          <p className="text-sm text-slate-500">
            إضافة الموظفين، تعيين الأدوار، وتفعيل أو تعطيل الحسابات مع تسجيل كل عملية في سجل
            التدقيق.
          </p>
        </div>

        <button type="button" onClick={() => setModalOpen(true)} className="btn-primary">
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>إضافة موظف جديد</span>
        </button>
      </div>

      {/* Filters */}
      <div className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث بالاسم، البريد، أو رقم الهاتف..."
            aria-label="بحث عن مستخدم"
            className="input-field pr-10"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as RoleCode | '')}
          aria-label="تصفية حسب الدور"
          className="input-field sm:w-56"
        >
          <option value="">جميع الأدوار</option>
          {ALL_MANAGEMENT_ROLES.map((code) => (
            <option key={code} value={code}>
              {ROLE_LABELS[code].nameAr}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={loadUsers}
          className="btn-secondary shrink-0"
          aria-label="تحديث القائمة"
        >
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
            <Spinner size="md" label="جاري تحميل المستخدمين..." />
            <p className="text-sm text-slate-500">جاري تحميل حسابات الموظفين...</p>
          </div>
        ) : !data || data.items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Users className="h-7 w-7" aria-hidden="true" />}
              title="لا توجد حسابات مطابقة"
              description="لم يتم العثور على موظفين مطابقين لمعايير البحث الحالية."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-right text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th scope="col" className="px-5 py-3.5">الاسم الكامل</th>
                  <th scope="col" className="px-5 py-3.5">البريد الإلكتروني</th>
                  <th scope="col" className="px-5 py-3.5">الدور</th>
                  <th scope="col" className="px-5 py-3.5">الحالة</th>
                  <th scope="col" className="px-5 py-3.5">آخر دخول</th>
                  <th scope="col" className="px-5 py-3.5">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {data.items.map((item) => {
                  const roleMeta = ROLE_LABELS[item.role.code];
                  const isSelf = item.id === currentUser?.id;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-5 py-3.5 font-semibold text-slate-900">
                        {item.fullName}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-slate-600" dir="ltr">
                        {item.email}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${roleMeta.badgeClass}`}
                        >
                          {roleMeta.nameAr}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            item.isActive
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              item.isActive ? 'bg-emerald-500' : 'bg-slate-400'
                            }`}
                          />
                          {item.isActive ? 'نشط' : 'معطّل'}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-xs text-slate-500">
                        {item.lastLoginAt
                          ? new Date(item.lastLoginAt).toLocaleString('ar-YE')
                          : 'لم يسجل دخول بعد'}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() => handleToggleStatus(item)}
                          title={isSelf ? 'لا يمكنك تعطيل حسابك الحالي' : undefined}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                            item.isActive
                              ? 'text-rose-700 hover:bg-rose-50'
                              : 'text-emerald-700 hover:bg-emerald-50'
                          }`}
                        >
                          {item.isActive ? (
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
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create user modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-user-title"
        >
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-5 flex items-center justify-between">
              <h3 id="create-user-title" className="text-lg font-bold text-slate-900">
                إنشاء حساب موظف جديد
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="إغلاق النافذة"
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

            <form onSubmit={handleCreateUser} className="space-y-4">
              <div>
                <label htmlFor="u-name" className="mb-1 block text-sm font-semibold text-slate-700">
                  الاسم الكامل
                </label>
                <input
                  id="u-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="input-field"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="u-email" className="mb-1 block text-sm font-semibold text-slate-700">
                    البريد الإلكتروني
                  </label>
                  <input
                    id="u-email"
                    type="email"
                    required
                    dir="ltr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="input-field text-left"
                  />
                </div>
                <div>
                  <label htmlFor="u-phone" className="mb-1 block text-sm font-semibold text-slate-700">
                    رقم الهاتف (اختياري)
                  </label>
                  <input
                    id="u-phone"
                    type="tel"
                    dir="ltr"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="input-field text-left"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="u-role" className="mb-1 block text-sm font-semibold text-slate-700">
                    الدور الوظيفي
                  </label>
                  <select
                    id="u-role"
                    value={roleCode}
                    onChange={(e) => setRoleCode(e.target.value as RoleCode)}
                    className="input-field"
                  >
                    {ALL_MANAGEMENT_ROLES.map((code) => (
                      <option key={code} value={code}>
                        {ROLE_LABELS[code].nameAr}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="u-password"
                    className="mb-1 block text-sm font-semibold text-slate-700"
                  >
                    كلمة المرور الأولية
                  </label>
                  <input
                    id="u-password"
                    type="password"
                    required
                    minLength={10}
                    dir="ltr"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="10 أحرف على الأقل"
                    className="input-field text-left"
                  />
                </div>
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
                  {saving ? 'جاري الحفظ...' : 'حفظ الحساب'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
