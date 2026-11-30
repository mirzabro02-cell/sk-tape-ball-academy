import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { PageContainer } from '@/src/components/layout/PageContainer';
import { PageHero } from '@/src/components/ui/PageHero';
import type { BreadcrumbItem } from '@/src/components/ui/Breadcrumbs';

export interface AccountPageShellProps {
  kicker: string;
  title: string;
  description: string;
  children: ReactNode;
  maxWidth?: 'md' | 'lg' | 'xl';
  pageKey?: string;
  breadcrumbs?: BreadcrumbItem[];
}

const WIDTH_CLASSES = {
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
} as const;

export function AccountPageShell({
  kicker,
  title,
  description,
  children,
  maxWidth = 'md',
  pageKey,
  breadcrumbs,
}: AccountPageShellProps) {
  return (
    <div>
      <PageHero
        pageKey={pageKey}
        breadcrumbs={breadcrumbs ?? [{ label: 'Home', to: '/' }, { label: title }]}
        kicker={kicker}
        title={title}
        description={description}
        actions={
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D5A83C] hover:text-white transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Home</span>
          </Link>
        }
      />

      <PageContainer className="mt-10 sm:mt-14">
        <div className={`mx-auto w-full ${WIDTH_CLASSES[maxWidth]} space-y-6`}>{children}</div>
      </PageContainer>
    </div>
  );
}
