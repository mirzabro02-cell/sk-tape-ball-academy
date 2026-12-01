import { useDocumentTitle } from '@/src/hooks/useDocumentTitle';
import { PageContainer } from '@/src/components/layout/PageContainer';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { PageHero } from '@/src/components/ui/PageHero';

export function NotFoundPage() {
  useDocumentTitle('Page Not Found');

  return (
    <div>
      <PageHero
        breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Page Not Found' }]}
        kicker="404 · Route Not Found"
        title="Page Not Available"
        description="The requested path is not configured in SK Tape Ball Academy routes."
        actions={
          <Button to="/" variant="primary" size="lg" shape="pill">
            Back to Home
          </Button>
        }
      />

      <PageContainer className="mt-10 sm:mt-14">
        <Card className="mx-auto max-w-xl text-center" padding="lg">
          <p className="text-xs font-bold uppercase tracking-wider text-[#C8202B] dark:text-[#D5A52B]">
            404 · Route Not Found
          </p>
          <h2 className="mt-2 text-2xl font-bold text-[#07152C] dark:text-white">
            Requested Route Not Found
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#475569] dark:text-[#B4C4DC]">
            Use the navigation bar below the header or return to the SK Tape Ball Academy homepage.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Button to="/" variant="primary">
              Back to Home
            </Button>
            <Button to="/contact" variant="outline">
              Contact Page
            </Button>
          </div>
        </Card>
      </PageContainer>
    </div>
  );
}
