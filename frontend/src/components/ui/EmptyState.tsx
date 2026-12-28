import { ReactNode } from 'react';

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description: string;
  badge?: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, badge, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 px-6 py-12 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-movix-600 shadow-sm ring-1 ring-slate-200/80">
        {icon}
      </div>
      {badge && (
        <span className="mb-2 inline-flex items-center rounded-full border border-movix-200 bg-movix-50 px-3 py-0.5 text-xs font-medium text-movix-700">
          {badge}
        </span>
      )}
      <h3 className="text-base font-bold text-slate-900">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm leading-6 text-slate-600">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
