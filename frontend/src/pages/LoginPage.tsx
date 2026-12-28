import { FormEvent, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';
import { BrandLogo } from '../components/ui/BrandLogo';
import { Spinner } from '../components/ui/Spinner';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../lib/api-client';

export function LoginPage() {
  const { login, isAuthenticated, isLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = (location.state as { from?: string } | null)?.from || '/';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slatebg">
        <Spinner size="lg" label="جاري تحميل الصفحة..." />
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }

  function validate(): boolean {
    const nextErrors: { email?: string; password?: string } = {};
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      nextErrors.email = 'يرجى إدخال البريد الإلكتروني.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = 'صيغة البريد الإلكتروني غير صحيحة.';
    }

    if (!password) {
      nextErrors.password = 'يرجى إدخال كلمة المرور.';
    } else if (password.length < 8) {
      nextErrors.password = 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.';
    }

    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setErrorMessage(null);

    if (!validate()) return;

    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate(redirectTo, { replace: true });
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        const detail = error instanceof Error ? ` (${error.message})` : '';
        setErrorMessage(`تعذر الاتصال بالخادم. تأكد من تشغيل الواجهة البرمجية ثم أعد المحاولة.${detail}`);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid min-h-screen grid-cols-1 bg-slatebg lg:grid-cols-2" dir="rtl">
      {/* Brand panel */}
      <div className="hidden flex-col justify-between bg-gradient-to-bl from-movix-900 via-movix-800 to-movix-600 p-12 text-white lg:flex">
        <BrandLogo inverted />

        <div className="max-w-md space-y-5">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1 text-xs font-medium text-movix-50 ring-1 ring-inset ring-white/20">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            منصة عمليات داخلية مؤمّنة
          </span>
          <h1 className="text-3xl font-extrabold leading-snug">
            إدارة موحّدة لعمليات التوصيل في موفيكس
          </h1>
          <p className="text-sm leading-7 text-movix-100">
            سجّل الدخول بحسابك الإداري للوصول إلى لوحة التحكم، إدارة الموظفين والصلاحيات، ومراجعة
            سجل التدقيق الأمني.
          </p>
        </div>

        <p className="text-xs text-movix-200">
          © {new Date().getFullYear()} MOVIX Management — المرحلة الأولى (الأساس والمصادقة).
        </p>
      </div>

      {/* Login form panel */}
      <div className="flex flex-col items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="mb-8 flex justify-center lg:hidden">
            <BrandLogo />
          </div>

          <div className="card p-6 sm:p-8">
            <div className="mb-6">
              <h2 className="text-xl font-bold text-slate-900">تسجيل الدخول</h2>
              <p className="mt-1.5 text-sm text-slate-500">
                أدخل بيانات حساب الموظف للوصول إلى لوحة الإدارة.
              </p>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div>
                <label htmlFor="login-email" className="mb-1.5 block text-sm font-semibold text-slate-700">
                  البريد الإلكتروني
                </label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="login-email"
                    name="email"
                    type="email"
                    autoComplete="username"
                    dir="ltr"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
                    }}
                    placeholder="name@movix.local"
                    aria-invalid={Boolean(fieldErrors.email)}
                    aria-describedby={fieldErrors.email ? 'login-email-error' : undefined}
                    className={`input-field pr-10 text-left ${
                      fieldErrors.email ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100' : ''
                    }`}
                  />
                </div>
                {fieldErrors.email && (
                  <p id="login-email-error" className="mt-1.5 text-xs font-medium text-rose-600">
                    {fieldErrors.email}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="mb-1.5 block text-sm font-semibold text-slate-700"
                >
                  كلمة المرور
                </label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    dir="ltr"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (fieldErrors.password) {
                        setFieldErrors((prev) => ({ ...prev, password: undefined }));
                      }
                    }}
                    placeholder="••••••••••"
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby={fieldErrors.password ? 'login-password-error' : undefined}
                    className={`input-field pl-10 pr-10 text-left ${
                      fieldErrors.password
                        ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-100'
                        : ''
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 transition hover:text-slate-600"
                    aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {fieldErrors.password && (
                  <p id="login-password-error" className="mt-1.5 text-xs font-medium text-rose-600">
                    {fieldErrors.password}
                  </p>
                )}
              </div>

              <button type="submit" disabled={submitting} className="btn-primary mt-2 w-full">
                {submitting ? (
                  <>
                    <Spinner size="sm" label="جاري تسجيل الدخول..." />
                    <span>جاري التحقق من البيانات...</span>
                  </>
                ) : (
                  'تسجيل الدخول'
                )}
              </button>
            </form>
          </div>

          <p className="mt-5 text-center text-xs leading-6 text-slate-500">
            الدخول متاح للموظفين المصرح لهم فقط. تُسجّل عمليات الدخول في سجل التدقيق الأمني.
          </p>
        </div>
      </div>
    </div>
  );
}
