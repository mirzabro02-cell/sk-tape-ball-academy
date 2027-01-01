import Link from 'next/link';
import { Trophy, MapPin, Phone, Mail } from 'lucide-react';
import { NAV_LINKS, ACADEMY, CONTACT } from '@/lib/constants';

export function Footer() {
  return (
    <footer className="border-t border-border bg-muted/30">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-4 lg:px-8">
        <div>
          <div className="flex items-center gap-2 font-semibold"><span className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-primary-foreground"><Trophy className="h-5 w-5" /></span><span className="text-sm font-bold uppercase">{ACADEMY.name}</span></div>
          <p className="mt-3 text-sm text-muted-foreground">{ACADEMY.tagline}</p>
        </div>
      </div>
      <div className="border-t border-border py-4 text-center text-xs text-muted-foreground">© {new Date().getFullYear()} {ACADEMY.name}. All rights reserved.</div>
    </footer>
  );
}
