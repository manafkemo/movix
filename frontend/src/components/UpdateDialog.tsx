import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Download, RefreshCw, Sparkles, X } from 'lucide-react';
import type { Update } from '@tauri-apps/plugin-updater';

type DialogState = 'idle' | 'available' | 'downloading' | 'ready' | 'error';

function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export function UpdateDialog() {
  const [update, setUpdate] = useState<Update | null>(null);
  const [state, setState] = useState<DialogState>('idle');
  const [progress, setProgress] = useState<number>(0);
  const [downloadedBytes, setDownloadedBytes] = useState<number>(0);
  const [totalBytes, setTotalBytes] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isTauriRuntime()) {
      // Skip updater checks in normal web browser / Vite dev mode.
      return;
    }

    let cancelled = false;

    async function checkForUpdates() {
      try {
        const { check } = await import('@tauri-apps/plugin-updater');
        const found = await check();
        if (!cancelled && found) {
          setUpdate(found);
          setState('available');
        }
      } catch {
        // Silently ignore update check failures (e.g., offline or placeholder pubkey).
      }
    }

    checkForUpdates();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleInstall() {
    if (!update) return;
    setState('downloading');
    setErrorMessage(null);
    setProgress(0);
    setDownloadedBytes(0);
    setTotalBytes(null);

    try {
      let received = 0;
      let contentLength: number | null = null;

      await update.downloadAndInstall((event) => {
        if (event.event === 'Started') {
          contentLength = event.data.contentLength ?? null;
          setTotalBytes(contentLength);
        } else if (event.event === 'Progress') {
          received += event.data.chunkLength;
          setDownloadedBytes(received);
          if (contentLength && contentLength > 0) {
            setProgress(Math.min(100, Math.round((received / contentLength) * 100)));
          }
        } else if (event.event === 'Finished') {
          setProgress(100);
        }
      });

      setState('ready');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر تنزيل التحديث أو تثبيته.');
      setState('error');
    }
  }

  async function handleRelaunch() {
    try {
      const { relaunch } = await import('@tauri-apps/plugin-process');
      await relaunch();
    } catch {
      setErrorMessage('تم تثبيت التحديث. يرجى إغلاق التطبيق وإعادة فتحه يدوياً.');
      setState('error');
    }
  }

  if (state === 'idle' || !update) {
    return null;
  }

  const downloadedMb = (downloadedBytes / (1024 * 1024)).toFixed(1);
  const totalMb = totalBytes ? (totalBytes / (1024 * 1024)).toFixed(1) : null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="update-dialog-title"
      dir="rtl"
    >
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-movix-50 text-movix-600">
              {state === 'ready' ? (
                <CheckCircle2 className="h-6 w-6 text-emerald-600" aria-hidden="true" />
              ) : (
                <Sparkles className="h-6 w-6" aria-hidden="true" />
              )}
            </div>
            <div>
              <h2 id="update-dialog-title" className="text-base font-bold text-slate-900">
                {state === 'ready'
                  ? 'التحديث جاهز لإعادة التشغيل'
                  : `تحديث جديد متاح (${update.version})`}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                الإصدار الحالي: {update.currentVersion}
              </p>
            </div>
          </div>

          {state !== 'downloading' && (
            <button
              type="button"
              onClick={() => setState('idle')}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              aria-label="إغلاق"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {update.body && state === 'available' && (
          <div className="mt-4 max-h-40 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-6 text-slate-700 whitespace-pre-wrap">
            {update.body}
          </div>
        )}

        {state === 'downloading' && (
          <div className="mt-5 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>جاري تنزيل التحديث...</span>
              <span dir="ltr">{totalBytes ? `${progress}%` : `${downloadedMb} MB`}</span>
            </div>
            <div
              className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200"
              role="progressbar"
              aria-valuenow={progress}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full bg-movix-600 transition-all duration-150"
                style={{ width: totalBytes ? `${progress}%` : '45%' }}
              />
            </div>
            <p className="text-[11px] text-slate-500" dir="ltr">
              {totalMb ? `${downloadedMb} MB / ${totalMb} MB` : `${downloadedMb} MB`}
            </p>
          </div>
        )}

        {state === 'ready' && (
          <p className="mt-4 text-sm leading-6 text-slate-600">
            تم تنزيل وتثبيت الإصدار <strong>{update.version}</strong> بنجاح. أعد تشغيل التطبيق
            لتفعيل التحديث.
          </p>
        )}

        {state === 'error' && errorMessage && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="mt-6 flex justify-end gap-2.5">
          {state === 'available' && (
            <>
              <button
                type="button"
                onClick={() => setState('idle')}
                className="btn-secondary"
              >
                لاحقاً
              </button>
              <button type="button" onClick={handleInstall} className="btn-primary">
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>تحديث الآن</span>
              </button>
            </>
          )}

          {state === 'ready' && (
            <>
              <button
                type="button"
                onClick={() => setState('idle')}
                className="btn-secondary"
              >
                لاحقاً
              </button>
              <button type="button" onClick={handleRelaunch} className="btn-primary">
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>إعادة التشغيل الآن</span>
              </button>
            </>
          )}

          {state === 'error' && (
            <>
              <button
                type="button"
                onClick={() => setState('idle')}
                className="btn-secondary"
              >
                إغلاق
              </button>
              <button type="button" onClick={handleInstall} className="btn-primary">
                إعادة المحاولة
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
