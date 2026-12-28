import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';

export function UnauthorizedPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slatebg p-6" dir="rtl">
      <div className="card w-full max-w-lg p-6 sm:p-8">
        <EmptyState
          icon={<ShieldAlert className="h-7 w-7 text-rose-600" aria-hidden="true" />}
          badge="خطأ 403"
          title="ليس لديك صلاحية للوصول إلى هذه الصفحة"
          description="هذا القسم مخصص لأدوار إدارية محددة. إذا كنت تعتقد أن ذلك خطأ، يرجى التواصل مع المدير الأعلى."
          action={
            <Link to="/" className="btn-primary">
              العودة إلى لوحة التحكم
            </Link>
          }
        />
      </div>
    </div>
  );
}
