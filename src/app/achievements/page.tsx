import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { Trophy } from 'lucide-react';

export const metadata = { title: 'Achievements', description: 'Achievements of SK Tape Ball Academy.' };

export default function AchievementsPage() {
  return (
    <>
      <PageHeader title="Achievements" description="Tournament, team and player accomplishments." />
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {['Tournament Achievements','Team Accomplishments','Player Achievements','Academy Milestones'].map((a) => <Card key={a}><CardContent className="pt-6"><Trophy className="h-8 w-8 text-accent" /><h3 className="mt-3 font-semibold">{a}</h3><p className="mt-1 text-sm text-muted-foreground">Verified records will be added here.</p></CardContent></Card>)}
        </div>
      </section>
    </>
  );
}
