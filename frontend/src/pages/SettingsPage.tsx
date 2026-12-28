import { FormEvent, useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Save } from 'lucide-react';
import { Spinner } from '../components/ui/Spinner';
import { ApiError, apiRequest } from '../lib/api-client';
import { SystemSettings } from '../types/finance';

export function SettingsPage() {
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [currency, setCurrency] = useState('YER');
  const [deliveryFee, setDeliveryFee] = useState('1000');
  const [driverCommission, setDriverCommission] = useState('700');
  const [companyCommission, setCompanyCommission] = useState('300');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<SystemSettings>('/settings');
      setSettings(data);
      setCurrency(data.currency);
      setDeliveryFee(String(data.defaultDeliveryFee));
      setDriverCommission(String(data.defaultDriverCommission));
      setCompanyCommission(String(data.defaultCompanyCommission));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تحميل إعدادات النظام.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    const fee = Number(deliveryFee);
    const driverComm = Number(driverCommission);
    const companyComm = Number(companyCommission);

    if (driverComm + companyComm > fee + 0.001) {
      setError('مجموع عمولة السائق وعمولة الشركة لا يمكن أن يتجاوز رسوم التوصيل الافتراضية.');
      return;
    }

    setSaving(true);
    try {
      const updated = await apiRequest<SystemSettings>('/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          currency: currency.trim().toUpperCase(),
          defaultDeliveryFee: fee,
          defaultDriverCommission: driverComm,
          defaultCompanyCommission: companyComm,
        }),
      });
      setSettings(updated);
      setSuccess('تم حفظ الإعدادات الافتراضية بنجاح وتسجيل العملية في سجل التدقيق.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر حفظ الإعدادات.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <h2 className="text-lg font-bold text-slate-900">إعدادات العملة والعمولات الافتراضية</h2>
        <p className="text-sm text-slate-500">
          تُستخدم هذه القيم كقيم افتراضية عند تسجيل الطلبات اليدوية الجديدة (مع إمكانية تعديلها لكل
          طلب).
        </p>
      </div>

      {loading ? (
        <div className="card flex flex-col items-center justify-center gap-3 py-16">
          <Spinner size="md" label="جاري تحميل الإعدادات..." />
          <p className="text-sm text-slate-500">جاري تحميل الإعدادات...</p>
        </div>
      ) : (
        <div className="card p-6">
          {error && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div
              role="status"
              className="mb-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{success}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="s-currency" className="mb-1 block text-sm font-semibold text-slate-700">
                العملة الافتراضية
              </label>
              <input
                id="s-currency"
                type="text"
                required
                dir="ltr"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="input-field max-w-xs text-left uppercase"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="s-fee" className="mb-1 block text-sm font-semibold text-slate-700">
                  رسوم التوصيل الافتراضية
                </label>
                <input
                  id="s-fee"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  dir="ltr"
                  value={deliveryFee}
                  onChange={(e) => setDeliveryFee(e.target.value)}
                  className="input-field text-left"
                />
              </div>

              <div>
                <label htmlFor="s-dcomm" className="mb-1 block text-sm font-semibold text-slate-700">
                  عمولة السائق الافتراضية
                </label>
                <input
                  id="s-dcomm"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  dir="ltr"
                  value={driverCommission}
                  onChange={(e) => setDriverCommission(e.target.value)}
                  className="input-field text-left"
                />
              </div>

              <div>
                <label htmlFor="s-ccomm" className="mb-1 block text-sm font-semibold text-slate-700">
                  عمولة الشركة الافتراضية
                </label>
                <input
                  id="s-ccomm"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  dir="ltr"
                  value={companyCommission}
                  onChange={(e) => setCompanyCommission(e.target.value)}
                  className="input-field text-left"
                />
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 pt-4">
              <div className="text-xs text-slate-500">
                {settings?.updatedBy
                  ? `آخر تعديل بواسطة ${settings.updatedBy.fullName} — ${new Date(settings.updatedAt).toLocaleString('ar-YE')}`
                  : 'القيم الافتراضية للنظام'}
              </div>
              <button type="submit" disabled={saving} className="btn-primary">
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>{saving ? 'جاري الحفظ...' : 'حفظ الإعدادات'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
