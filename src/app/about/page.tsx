import { PageHeader } from '@/components/layout/PageHeader';
import { ACADEMY } from '@/lib/constants';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const VALUES = ['Discipline', 'Respect', 'Teamwork', 'Consistency', 'Growth'];

export const metadata = { title: 'About Academy', description: 'About SK Tape Ball Academy.' };

export default function AboutPage() {
  return (
    <>
      <PageHeader title="About Academy" description="Our identity, vision and training philosophy." />
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-2">
          <div>
            <h2 className="text-xl font-semibold">Academy Introduction</h2>
            <p className="mt-3 text-muted-foreground">{ACADEMY.name} was founded on {ACADEMY.established} by {ACADEMY.founder} in {ACADEMY.location}. The academy is dedicated to tape-ball cricket training and player development.</p>
            <h2 className="mt-6 text-xl font-semibold">Vision</h2><p className="mt-3 text-muted-foreground">To become a respected cricket training academy that nurtures disciplined, skilled and confident players.</p>
            <h2 className="mt-6 text-xl font-semibold">Mission</h2><p className="mt-3 text-muted-foreground">To provide structured, high-quality cricket training in a safe and motivating environment.</p>
            <h2 className="mt-6 text-xl font-semibold">Training Philosophy</h2><p className="mt-3 text-muted-foreground">We believe in fundamentals first: technique, fitness, discipline and match awareness.</p>
          </div>
          <div>
            <h2 className="text-xl font-semibold">Core Values</h2>
            <div className="mt-3 flex flex-wrap gap-2">{VALUES.map((v) => <span key={v} className="rounded-full border border-border bg-muted/40 px-3 py-1 text-sm">{v}</span>)}</div>
            <h2 className="mt-6 text-xl font-semibold">Founder</h2>
            <Card className="mt-3"><CardHeader><CardTitle>{ACADEMY.founder}</CardTitle></CardHeader><CardContent><p className="text-sm text-muted-foreground">Founder and owner of {ACADEMY.name}. Founder details will be expanded with verified information.</p></CardContent></Card>
            <h2 className="mt-6 text-xl font-semibold">Academy Journey</h2><p className="mt-3 text-muted-foreground">Established {ACADEMY.established}. Further milestones will be added as verified.</p>
          </div>
        </div>
      </section>
    </>
  );
}
