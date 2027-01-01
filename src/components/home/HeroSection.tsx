import Link from 'next/link';
import { ArrowRight, Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ACADEMY } from '@/lib/constants';

export function HeroSection() {
  return (
    <section className="relative overflow-hidden bg-primary text-primary-foreground">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,oklch(0.78_0.12_85/0.25),transparent_60%)]" />
      <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-28 lg:px-8 lg:py-36">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium uppercase tracking-wider"><Trophy className="h-3.5 w-3.5" /> Est. {ACADEMY.established}</div>
          <h1 className="mt-6 text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">{ACADEMY.name}</h1>
          <p className="mt-3 text-lg font-medium tracking-wide text-accent sm:text-xl">{ACADEMY.tagline}</p>
          <p className="mt-5 max-w-xl text-base text-primary-foreground/80 sm:text-lg">Professional tape-ball cricket training in {ACADEMY.location}. Founded by {ACADEMY.founder}. Where discipline meets opportunity.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button render={<Link href="/admissions" />} size="lg" variant="secondary">Admission Inquiry <ArrowRight className="ml-2 h-4 w-4" /></Button>
            <Button render={<Link href="/programs" />} size="lg" variant="outline" className="border-white/30 bg-transparent text-white hover:bg-white/10">Explore Programs</Button>
          </div>
        </div>
      </div>
    </section>
  );
}
