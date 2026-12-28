interface SpinnerProps {
  label?: string;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_MAP = {
  sm: 'h-4 w-4 border-2',
  md: 'h-6 w-6 border-2',
  lg: 'h-10 w-10 border-[3px]',
};

export function Spinner({ label = 'جاري التحميل...', size = 'md' }: SpinnerProps) {
  return (
    <div className="inline-flex items-center gap-2.5 text-slate-600" role="status" aria-live="polite">
      <span
        className={`${SIZE_MAP[size]} animate-spin rounded-full border-movix-200 border-t-movix-600`}
        aria-hidden="true"
      />
      <span className="sr-only">{label}</span>
    </div>
  );
}
