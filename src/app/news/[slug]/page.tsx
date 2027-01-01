import { PageHeader } from '@/components/layout/PageHeader';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';

export const revalidate = 60;

export default async function NewsArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  let article: any = null;
  try { if (process.env.DATABASE_URL && prisma) article = await prisma.newsArticle.findUnique({ where: { slug } }); } catch { article = null; }
  if (!article || !article.isPublished) notFound();
  return (
    <>
      <PageHeader title={article.title} description={article.excerpt ?? undefined} />
      <article className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <p className="text-xs text-muted-foreground">{article.publishedAt ? new Date(article.publishedAt).toLocaleDateString() : ''}</p>
        <div className="prose mt-6 max-w-none text-foreground">{article.content}</div>
      </article>
    </>
  );
}
