import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardContent } from '@/components/ui/card';

export const metadata = { title: 'Coaches', description: 'Coaching staff at SK Tape Ball Academy.' };

const COACHES = [
  { name: 'Coach Name', role: 'Head Coach', experience: 'Experience details pending', specialization: 'Tape-ball cricket' },
  { name: 'Coach Name', role: 'Assistant Coach', experience: 'Experience details pending', specialization: 'Batting' },
  { name: 'Coach Name', role: 'Fitness Coach', experience: 'Experience details pending', specialization: 'Strength & conditioning' },
];

export default function CoachesPage() {
  return (
    <>
      <PageHeader title="Coaches" description="Our coaching staff." />
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {COACHES.map((c, i) => <Card key={i}><CardContent className="pt-6 text-center"><div className="mx-auto h-28 w-28 rounded-full bg-muted" /><h3 className="mt-4 text-lg font-semibold">{c.name}</h3><p className="text-sm text-accent">{c.role}</p><p className="mt-2 text-sm text-muted-foreground">{c.specialization}</p><p className="mt-1 text-xs text-muted-foreground">{c.experience}</p><p className="mt-3 text-xs text-muted-foreground">Profiles will be updated with verified information.</p></CardContent></Card>)}
        </div>
      </section>
    </>
  );
}
