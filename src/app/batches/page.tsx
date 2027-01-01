import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export const metadata = { title: 'Batches & Training', description: 'Training batches at SK Tape Ball Academy.' };

export default function BatchesPage() {
  return (
    <>
      <PageHeader title="Batches & Training" description="Training schedule and admission information." />
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-2">
          <Card><CardHeader><CardTitle>Available Batches</CardTitle></CardHeader><CardContent><p className="text-sm text-muted-foreground">Batch details and timings are provided by the academy. Please inquire for current availability.</p></CardContent></Card>
          <Card><CardHeader><CardTitle>Admission Instructions</CardTitle></CardHeader><CardContent><ol className="list-decimal space-y-2 pl-5 text-sm text-muted-foreground"><li>Submit an admission inquiry form.</li><li>The academy reviews your request.</li><li>You are contacted for confirmation and next steps.</li></ol></CardContent></Card>
        </div>
      </section>
    </>
  );
}
