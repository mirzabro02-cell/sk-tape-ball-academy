import Link from 'next/link';
import { Trophy, MapPin, Phone, Mail } from 'lucide-react';
import { NAV_LINKS, ACADEMY, CONTACT } from '@/lib/constants';

export function Footer() {
  return (
    <footer className="border-t border-border bg-muted/30">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-4 lg:px-8">
        <div>
          <div className="flex items-center gap-2 font-semibold">
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-primary-foreground"><Trophy className="h-5 w-5" /></span>
            <span className="text-sm font-bold uppercase">{ACADEMY.name}</span>
          </div>
          <p className="mt-3 text-sm text-muted-foreground">{ACADEMY.tagline}</p>
          <p className="mt-2 text-xs text-muted-foreground">Founded {ACADEMY.established} by {ACADEMY.founder}.</p>
        </div>
        <div>
          <h3 className="text-sm font-semibold">Quick Links</h3>
          <ul className="mt-3 space-y-2">{NAV_LINKS.slice(0, 6).map((l) => <li key={l.href}><Link href={l.href} className="text-sm text-muted-foreground hover:text-foreground">{l.label}</Link></li>)}</ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold">More</h3>
          <ul className="mt-3 space-y-2">{NAV_LINKS.slice(6).map((l) => <li key={l.href}><Link href={l.href} className="text-sm text-muted-foreground hover:text-foreground">{l.label}</Link></li>)}<li><Link href="/admissions" className="text-sm text-muted-foreground hover:text-foreground">Admissions</Link></li></ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold">Contact</h3>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li className="flex items-center gap-2"><MapPin className="h-4 w-4" /> {ACADEMY.location}</li>
            <li className="flex items-center gap-2"><Phone className="h-4 w-4" /> {CONTACT.phone}</li>
            <li className="flex items-center gap-2"><Mail className="h-4 w-4" /> {CONTACT.email}</li>
          </ul>
          <p className="mt-3 text-xs text-muted-foreground">Contact details are placeholders until official numbers are confirmed.</p>
        </div>
      </div>
      <div className="border-t border-border py-4 text-center text-xs text-muted-foreground">© {new Date().getFullYear()} {ACADEMY.name}. All rights reserved.</div>
    </footer>
  );
}
