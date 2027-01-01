import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { Toaster } from '@/components/ui/sonner';
import { ClerkProvider } from '@clerk/nextjs';
import { SITE_NAME, SITE_DESCRIPTION, SITE_TAGLINE } from '@/lib/constants';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'),
  title: { default: `${SITE_NAME} | ${SITE_TAGLINE}`, template: `%s | ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  keywords: ['Tape Ball Cricket Academy Lahore', 'Cricket Academy in Sabzazar', 'Cricket Training Lahore', 'Tape Ball Cricket Training', 'SK Tape Ball Academy'],
  openGraph: { title: SITE_NAME, description: SITE_DESCRIPTION, type: 'website', locale: 'en_PK', siteName: SITE_NAME },
  twitter: { card: 'summary_large_image', title: SITE_NAME, description: SITE_DESCRIPTION },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const clerkKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  const body = (
    <body className="flex min-h-full flex-col bg-background text-foreground">
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
      <Toaster />
    </body>
  );
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      {clerkKey ? <ClerkProvider publishableKey={clerkKey}>{body}</ClerkProvider> : body}
    </html>
  );
}
