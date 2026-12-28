import { Link } from 'react-router-dom';
import { Clock } from 'lucide-react';
import { EmptyState } from '../components/ui/EmptyState';

interface SectionPlaceholderPageProps {
  title: string;
  description: string;
}

export function SectionPlaceholderPage({ title, description }: SectionPlaceholderPageProps) {
  return (
    <div className="card p-6 sm:p-8">
      <EmptyState
        icon={<Clock className="h-7 w-7" aria-hidden="true" />}
        badge="خارج نطاق المرحلة الأولى"
        title={title}
        description={description}
        action={
          <Link to="/" className="btn-secondary">
            العودة إلى لوحة التحكم
          </Link>
        }
      />
    </div>
  );
}
