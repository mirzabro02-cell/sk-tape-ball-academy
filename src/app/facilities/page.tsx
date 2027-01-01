import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardContent } from '@/components/ui/card';

export const metadata = { title: 'Facilities', description: 'Academy facilities.' };

const FACILITIES = ['Training Ground', 'Nets', 'Fitness Area', 'Changing Rooms'];

export default function FacilitiesPage() {
  return (
    <>
      <PageHeader title="Facilities" description="Academy facilities and infrastructure." />
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <p className="text-sm text-muted-foreground">Facility details will be updated with verified information.</p>
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {FACILITIES.map((f) => <Card key={f}><CardContent className="pt-6"><h3 className="font-semibold">{f}</h3><p className="mt-1 text-sm text-muted-foreground">Description pending verification.</p></CardContent></Card>)}
        </div>
      </section>
    </>
  );
}
