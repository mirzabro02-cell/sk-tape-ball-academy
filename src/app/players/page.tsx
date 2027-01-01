import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardContent } from '@/components/ui/card';

export const metadata = { title: 'Players', description: 'Players at SK Tape Ball Academy.' };

const PLAYERS = [
  { name: 'Player Name', role: 'Batsman' },
  { name: 'Player Name', role: 'Bowler' },
  { name: 'Player Name', role: 'All-rounder' },
  { name: 'Player Name', role: 'Wicketkeeper' },
];

export default function PlayersPage() {
  return (
    <>
      <PageHeader title="Players" description="Our player roster." />
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <p className="text-sm text-muted-foreground">Player profiles and achievements will be added with verified information. Private details are never published.</p>
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {PLAYERS.map((p, i) => <Card key={i}><CardContent className="pt-6 text-center"><div className="mx-auto h-24 w-24 rounded-full bg-muted" /><h3 className="mt-3 font-semibold">{p.name}</h3><p className="text-sm text-muted-foreground">{p.role}</p></CardContent></Card>)}
        </div>
      </section>
    </>
  );
}
