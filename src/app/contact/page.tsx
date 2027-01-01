import { PageHeader } from '@/components/layout/PageHeader';
import { ContactForm } from '@/components/forms/ContactForm';
import { ACADEMY, CONTACT } from '@/lib/constants';
import { Card, CardContent } from '@/components/ui/card';
import { MapPin, Phone, Mail } from 'lucide-react';

export const metadata = { title: 'Contact Us', description: 'Contact SK Tape Ball Academy.' };

export default function ContactPage() {
  return (
    <>
      <PageHeader title="Contact Us" description="Get in touch with the academy." />
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-2">
          <div><h2 className="text-xl font-semibold">Send a Message</h2><div className="mt-4"><ContactForm /></div></div>
          <div className="space-y-4">
            <Card><CardContent className="pt-6 space-y-3"><div className="flex items-center gap-2 text-sm"><MapPin className="h-4 w-4" /> {ACADEMY.location}</div><div className="flex items-center gap-2 text-sm"><Phone className="h-4 w-4" /> {CONTACT.phone}</div><div className="flex items-center gap-2 text-sm"><Mail className="h-4 w-4" /> {CONTACT.email}</div><p className="text-xs text-muted-foreground">Contact details are placeholders until official numbers are confirmed.</p></CardContent></Card>
            <Card><CardContent className="pt-6"><h3 className="font-semibold">WhatsApp</h3><p className="mt-1 text-sm text-muted-foreground">WhatsApp link will be added once an official number is confirmed.</p></CardContent></Card>
            <Card><CardContent className="pt-6"><h3 className="font-semibold">Location Map</h3><p className="mt-1 text-sm text-muted-foreground">Google Maps embed will be added once an exact verified location is available.</p></CardContent></Card>
          </div>
        </div>
      </section>
    </>
  );
}
