import type { MetadataRoute } from 'next';

const BASE = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

export default function sitemap(): MetadataRoute.Sitemap {
  const staticRoutes = ['/', '/about', '/programs', '/coaches', '/batches', '/players', '/achievements', '/matches', '/gallery', '/news', '/facilities', '/contact', '/admissions'];
  return staticRoutes.map((route) => ({ url: `${BASE}${route}`, lastModified: new Date(), changeFrequency: 'weekly', priority: route === '/' ? 1 : 0.7 }));
}
