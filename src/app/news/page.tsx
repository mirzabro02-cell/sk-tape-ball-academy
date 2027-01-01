import { PageHeader } from '@/components/layout/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import type { NewsArticle } from '@prisma/client';

export const metadata = { title: 'News & Updates', description: 'Latest news from SK Tape Ball Academy.' };
export const revalidate = 60;

async function getArticles() {
  try {
    if (!process.env.DATABASE_URL || !prisma) return [];
    return await prisma.newsArticle.findMany({ where: { isPublished: true }, orderBy: { publishedAt: 'desc' }, take: 20 });
  } catch { return []; }
}

export default async function NewsPage() {
  const articles = await getArticles();
  return (
    <>
      <PageHeader title="News & Updates" description="Latest announcements and articles." />
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        {articles.length === 0 ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{[1,2,3].map((i) => <Card key={i}><CardHeader><CardTitle>News headline placeholder</CardTitle></CardHeader><CardContent><p className="text-xs text-muted-foreground">Coming soon</p><p className="mt-2 text-sm text-muted-foreground">Updates will be published here.</p></CardContent></Card>)}</div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {articles.map((a: NewsArticle) => <Card key={a.id}><CardHeader><CardTitle><Link href={`/news/${a.slug}`} className="hover:text-accent">{a.title}</Link></CardTitle></CardHeader><CardContent><p className="text-xs text-muted-foreground">{a.publishedAt ? new Date(a.publishedAt).toLocaleDateString() : ''}</p><p className="mt-2 text-sm text-muted-foreground">{a.excerpt}</p></CardContent></Card>)}
          </div>
        )}
      </section>
    </>
  );
}
