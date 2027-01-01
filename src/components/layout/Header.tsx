'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { Menu, X, Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger, SheetClose } from '@/components/ui/sheet';
import { NAV_LINKS, SITE_NAME } from '@/lib/constants';

export function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/60 bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <span className="flex h-9 w-9 items-center justify-center rounded-md bg-primary text-primary-foreground"><Trophy className="h-5 w-5" /></span>
          <span className="hidden text-sm font-bold uppercase sm:inline">{SITE_NAME}</span>
        </Link>
        <nav className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((link) => {
            const active = pathname === link.href;
            return <Link key={link.href} href={link.href} className={`rounded-md px-3 py-2 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground ${active ? 'bg-accent text-accent-foreground' : 'text-muted-foreground'}`}>{link.label}</Link>;
          })}
        </nav>
        <div className="flex items-center gap-2">
          <Button render={<Link href="/admissions" />} size="sm" className="hidden md:inline-flex">Admissions</Button>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger render={<Button variant="ghost" size="icon" className="md:hidden" aria-label="Open menu" />}>{open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</SheetTrigger>
            <SheetContent side="right" className="w-72">
              <div className="mt-6 flex flex-col gap-1">
                {NAV_LINKS.map((link) => (
                  <SheetClose key={link.href} render={<Link href={link.href} className={`rounded-md px-3 py-2 text-sm font-medium ${pathname === link.href ? 'bg-accent text-accent-foreground' : 'text-muted-foreground'}`} />}>{link.label}</SheetClose>
                ))}
                <SheetClose render={<Button className="mt-4" />}><Link href="/admissions">Admissions Inquiry</Link></SheetClose>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
