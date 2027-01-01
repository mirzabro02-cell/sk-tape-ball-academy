'use client';

import { PageHeader } from '@/components/layout/PageHeader';
import { useState } from 'react';
import { Button } from '@/components/ui/button';

const CATEGORIES = ['All', 'Training', 'Matches', 'Events', 'Team'];

export default function GalleryPage() {
  const [category, setCategory] = useState('All');
  return (
    <>
      <PageHeader title="Gallery" description="Training, matches and academy events." />
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="flex flex-wrap gap-2">{CATEGORIES.map((c) => <Button key={c} variant={category === c ? 'default' : 'outline'} size="sm" onClick={() => setCategory(c)}>{c}</Button>)}</div>
        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{Array.from({ length: 12 }).map((_, i) => <div key={i} className="aspect-square rounded-lg bg-muted" />)}</div>
        <p className="mt-6 text-sm text-muted-foreground">Media will be loaded from Cloudflare R2 once configured.</p>
      </section>
    </>
  );
}
