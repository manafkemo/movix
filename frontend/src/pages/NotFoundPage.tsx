import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slatebg p-6" dir="rtl">
      <div className="card w-full max-w-lg p-6 sm:p-8">
        <EmptyState
          icon={<Compass className="h-7 w-7" aria-hidden="true" />}
          badge="خطأ 404"
          title="الصفحة غير موجودة"
          description="تحقق من الرابط الذي حاولت الوصول إليه أو عد إلى لوحة التحكم الرئيسية."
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
