import { Link } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { useAcademyState } from '@/src/context/AcademyStateContext';
import { DEFAULT_LEGAL_DOCUMENTS } from '@/src/data/legalContent';
import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { sanitizeConfirmedText, sanitizeEditableCmsText } from '@/src/utils/validation';
import { cn } from '@/src/utils/cn';
import { PageContainer } from '@/src/components/layout/PageContainer';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { PageHero } from '@/src/components/ui/PageHero';

export interface LegalPageProps {
  slug: string;
}

export function LegalPage({ slug }: LegalPageProps) {
  const { state } = useAcademyState();
  const docs = state.legalDocuments.length > 0 ? state.legalDocuments : DEFAULT_LEGAL_DOCUMENTS;
  const doc = docs.find((item) => item.slug === slug) ?? docs[0];

  const publishedDocs = docs.filter((item) => item.published === true);
  const title = sanitizeConfirmedText(doc.title) || 'Academy Policy';

  useDocumentTitle(title);

  const summary = doc.published
    ? sanitizeEditableCmsText(doc.summary, 'To be confirmed')
    : 'To be confirmed';

  const rawBody = doc.published ? sanitizeEditableCmsText(doc.content, 'To be confirmed') : 'To be confirmed';
  const paragraphs = rawBody
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div>
      <PageHero
        pageKey="legal"
        breadcrumbs={[{ label: 'Home', to: '/' }, { label: title }]}
        kicker="Academy Policy"
        title={title}
        description={summary}
        actions={
          <Button to="/contact" variant="outlineLight" size="sm" shape="pill">
            Contact Us
          </Button>
        }
      />

      <PageContainer className="mt-10 sm:mt-14">
        <div
          className={
            publishedDocs.length > 0
              ? 'grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start'
              : 'mx-auto max-w-3xl'
          }
        >
          {publishedDocs.length > 0 && (
            <aside className="lg:col-span-4 lg:sticky lg:top-[96px]">
              <Card padding="md" className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#7F95B8]">
                  <FileText className="h-4 w-4 text-[#07152C] dark:text-[#D5A52B]" aria-hidden="true" />
                  <span>Published Policy Documents</span>
                </div>
                <nav aria-label="Legal Documents Navigation" className="flex flex-col gap-1">
                  {publishedDocs.map((item) => (
                    <Link
                      key={item.slug}
                      to={item.routePath}
                      className={cn(
                        'rounded-[10px] px-3.5 py-2.5 text-sm font-medium transition-colors',
                        item.slug === doc.slug
                          ? 'bg-[#07152C] text-white font-semibold dark:bg-[#D5A52B] dark:text-[#07152C]'
                          : 'text-[#07152C] hover:bg-[#F5F7FA] dark:text-[#E2E8F0] dark:hover:bg-white/5',
                      )}
                    >
                      {item.shortLabel}
                    </Link>
                  ))}
                </nav>
              </Card>
            </aside>
          )}

          <div className={publishedDocs.length > 0 ? 'lg:col-span-8 space-y-6' : 'space-y-6'}>
            <Card padding="lg" className="space-y-3">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#C8202B] dark:text-[#D5A83C]">
                Official Policy Status
              </p>
              <h2 className="text-xl font-bold text-[#07152C] dark:text-white">{title}</h2>
              {paragraphs.map((paragraph, idx) => (
                <p
                  key={`${doc.slug}-p-${idx}`}
                  className="text-sm sm:text-base leading-relaxed text-[#475569] dark:text-[#B4C4DC] whitespace-pre-line"
                >
                  {paragraph}
                </p>
              ))}
            </Card>
          </div>
        </div>
      </PageContainer>
    </div>
  );
}
