import Link from 'next/link';
import { ArrowRight, Trophy, Users, Target, Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { HeroSection } from '@/components/home/HeroSection';
import { PROGRAMS, ACADEMY } from '@/lib/constants';

const WHY_CHOOSE = [
  { title: 'Structured Training', text: 'Disciplined sessions across batting, bowling, fielding and fitness.', icon: Target },
  { title: 'Experienced Coaching', text: 'Guidance from dedicated cricket coaches.', icon: Users },
  { title: 'Match Exposure', text: 'Regular practice matches and tournament participation.', icon: Trophy },
  { title: 'Safe Environment', text: 'A respectful, focused and growth-oriented academy culture.', icon: Shield },
];

const FAQS = [
  { q: 'Who can join SK Tape Ball Academy?', a: 'Players of various age groups interested in tape-ball cricket training. Contact the academy for current batch details.' },
  { q: 'Is admission automatic after submitting the inquiry?', a: 'No. The admission inquiry is a request. The academy reviews and contacts you for confirmation.' },
  { q: 'Do you provide equipment?', a: 'Please contact the academy for information about equipment and kit requirements.' },
  { q: 'Where is the academy located?', a: 'Sabzazar, Lahore, Pakistan.' },
];

export default function HomePage() {
  return (
    <>
      <HeroSection />
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-2 lg:items-center">
          <div>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">About {ACADEMY.name}</h2>
            <p className="mt-4 text-muted-foreground">Founded on {ACADEMY.established} by {ACADEMY.founder}, {ACADEMY.name} is a cricket training academy based in {ACADEMY.location}. We focus on disciplined tape-ball cricket development, combining skill training, fitness and match practice.</p>
            <p className="mt-3 text-muted-foreground">Our mission is to provide a structured environment where young players can develop their game and grow as athletes and individuals.</p>
            <Button render={<Link href="/about" />} variant="link" className="mt-4 px-0">Learn more about us <ArrowRight className="ml-1 h-4 w-4" /></Button>
          </div>
          <div className="rounded-2xl border border-border bg-muted/40 p-8">
            <div className="grid grid-cols-2 gap-4 text-center">
              <div className="rounded-lg bg-background p-4"><div className="text-2xl font-bold text-primary">2024</div><div className="text-xs text-muted-foreground">Established</div></div>
              <div className="rounded-lg bg-background p-4"><div className="text-2xl font-bold text-primary">Lahore</div><div className="text-xs text-muted-foreground">Location</div></div>
              <div className="rounded-lg bg-background p-4"><div className="text-2xl font-bold text-primary">7</div><div className="text-xs text-muted-foreground">Training Programs</div></div>
              <div className="rounded-lg bg-background p-4"><div className="text-2xl font-bold text-primary">Tape Ball</div><div className="text-xs text-muted-foreground">Specialization</div></div>
            </div>
          </div>
        </div>
      </section>
      <section className="bg-muted/30 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex items-end justify-between gap-4">
            <div><h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Cricket Training Programs</h2><p className="mt-2 text-muted-foreground">Comprehensive development across every discipline of the game.</p></div>
            <Button render={<Link href="/programs" />} variant="ghost" className="hidden sm:inline-flex">View all</Button>
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {PROGRAMS.map((p) => <Card key={p.slug} className="transition-shadow hover:shadow-md"><CardHeader><CardTitle className="text-lg">{p.title}</CardTitle></CardHeader><CardContent><p className="text-sm text-muted-foreground">{p.description}</p></CardContent></Card>)}
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Why Choose {ACADEMY.name}</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {WHY_CHOOSE.map((w) => <Card key={w.title}><CardHeader><w.icon className="h-8 w-8 text-accent" /><CardTitle className="mt-2 text-base">{w.title}</CardTitle></CardHeader><CardContent><p className="text-sm text-muted-foreground">{w.text}</p></CardContent></Card>)}
        </div>
      </section>
      <section className="bg-muted/30 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Our Coaches</h2>
          <p className="mt-2 text-muted-foreground">Dedicated coaches guiding players at every level.</p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1,2,3].map((i) => <Card key={i}><CardContent className="pt-6 text-center"><div className="mx-auto h-24 w-24 rounded-full bg-muted" /><h3 className="mt-4 font-semibold">Coach Name</h3><p className="text-sm text-muted-foreground">Head Coach — Tape Ball Cricket</p><p className="mt-2 text-xs text-muted-foreground">Coach profiles will be updated with verified information.</p></CardContent></Card>)}
          </div>
          <div className="mt-6"><Button render={<Link href="/coaches" />} variant="outline">View all coaches</Button></div>
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Player Highlights</h2>
        <p className="mt-2 text-muted-foreground">Genuine player achievements will be showcased here.</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1,2,3,4].map((i) => <Card key={i}><CardContent className="pt-6 text-center"><div className="mx-auto h-20 w-20 rounded-full bg-muted" /><h3 className="mt-3 font-semibold">Player Name</h3><p className="text-sm text-muted-foreground">All-rounder</p></CardContent></Card>)}
        </div>
        <div className="mt-6"><Button render={<Link href="/players" />} variant="outline">View players</Button></div>
      </section>
      <section className="bg-muted/30 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Achievements</h2>
          <p className="mt-2 text-muted-foreground">Verified team and player accomplishments.</p>
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {['Tournament Milestones','Team Accomplishments','Player Achievements'].map((a) => <Card key={a}><CardContent className="pt-6"><Trophy className="h-8 w-8 text-accent" /><h3 className="mt-3 font-semibold">{a}</h3><p className="mt-1 text-sm text-muted-foreground">Details will be added as verified.</p></CardContent></Card>)}
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Matches & Tournaments</h2>
        <p className="mt-2 text-muted-foreground">Upcoming fixtures and past match reports.</p>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <Card><CardHeader><CardTitle className="text-base">Upcoming Matches</CardTitle></CardHeader><CardContent><p className="text-sm text-muted-foreground">Announcements will appear here.</p></CardContent></Card>
          <Card><CardHeader><CardTitle className="text-base">Previous Matches</CardTitle></CardHeader><CardContent><p className="text-sm text-muted-foreground">Reports will appear here.</p></CardContent></Card>
        </div>
      </section>
      <section className="bg-muted/30 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Latest News & Announcements</h2>
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1,2,3].map((i) => <Card key={i}><CardContent className="pt-6"><p className="text-xs text-muted-foreground">Coming soon</p><h3 className="mt-2 font-semibold">News headline placeholder</h3><p className="mt-1 text-sm text-muted-foreground">Updates from the academy will be published here.</p></CardContent></Card>)}
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Gallery</h2>
        <p className="mt-2 text-muted-foreground">Training, matches and academy events.</p>
        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{[1,2,3,4,5,6,7,8].map((i) => <div key={i} className="aspect-square rounded-lg bg-muted" />)}</div>
        <div className="mt-6"><Button render={<Link href="/gallery" />} variant="outline">View full gallery</Button></div>
      </section>
      <section className="bg-muted/30 py-16">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Frequently Asked Questions</h2>
          <div className="mt-6 space-y-4">{FAQS.map((f) => <div key={f.q} className="rounded-lg border border-border bg-background p-4"><h3 className="font-semibold">{f.q}</h3><p className="mt-1 text-sm text-muted-foreground">{f.a}</p></div>)}</div>
        </div>
      </section>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="rounded-2xl bg-primary px-6 py-12 text-center text-primary-foreground sm:px-12">
          <h2 className="text-2xl font-bold sm:text-3xl">Ready to Join {ACADEMY.name}?</h2>
          <p className="mt-3 text-primary-foreground/80">Submit an admission inquiry today.</p>
          <div className="mt-6 flex justify-center gap-3">
            <Button render={<Link href="/admissions" />} size="lg" variant="secondary">Admission Inquiry</Button>
            <Button render={<Link href="/contact" />} size="lg" variant="outline" className="border-white/30 bg-transparent text-white hover:bg-white/10">Contact Us</Button>
          </div>
        </div>
      </section>
    </>
  );
}
