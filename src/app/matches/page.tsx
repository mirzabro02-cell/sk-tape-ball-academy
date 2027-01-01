import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export const metadata = { title: 'Matches & Tournaments', description: 'Matches at SK Tape Ball Academy.' };

export default function MatchesPage() {
  return (
    <>
      <PageHeader title="Matches & Tournaments" description="Upcoming and previous matches." />
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-2">
          <Card><CardHeader><CardTitle>Upcoming Matches</CardTitle></CardHeader><CardContent><p className="text-sm text-muted-foreground">Announcements will appear here.</p></CardContent></Card>
          <Card><CardHeader><CardTitle>Previous Matches</CardTitle></CardHeader><CardContent><p className="text-sm text-muted-foreground">Match reports will appear here.</p></CardContent></Card>
        </div>
      </section>
    </>
  );
}
