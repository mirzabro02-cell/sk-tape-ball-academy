import { PageHeader } from '@/components/layout/PageHeader';
import { PROGRAMS } from '@/lib/constants';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export const metadata = { title: 'Cricket Programs', description: 'Training programs at SK Tape Ball Academy.' };

export default function ProgramsPage() {
  return (
    <>
      <PageHeader title="Cricket Programs" description="Structured training across all disciplines." />
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {PROGRAMS.map((p) => <Card key={p.slug}><CardHeader><CardTitle>{p.title}</CardTitle></CardHeader><CardContent><p className="text-sm text-muted-foreground">{p.description}</p><p className="mt-3 text-xs text-muted-foreground">Schedules and fees are provided by the academy upon inquiry.</p></CardContent></Card>)}
        </div>
      </section>
    </>
  );
}
