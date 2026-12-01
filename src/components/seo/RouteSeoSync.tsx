import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useAcademyState } from '@/src/context/AcademyStateContext';

const ROUTE_DESCRIPTIONS: Record<string, string> = {
  '/': 'SK Tape Ball Academy — Where Dreams Meet Opportunities. Structured tape ball cricket coaching in Sabzazar, Lahore.',
  '/about':
    'Learn about SK Tape Ball Academy, founded by Sami Khan in Faisalabad on 18 August 2024 and operating in Sabzazar, Lahore.',
  '/programs':
    'Training areas listed by SK Tape Ball Academy: fitness, tape ball batting, tape ball bowling, and fielding.',
  '/coaches':
    'Coaching staff directory for SK Tape Ball Academy in Sabzazar, Lahore.',
  '/facilities':
    'Facility details for SK Tape Ball Academy. Unprovided details are marked To be confirmed.',
  '/schedule':
    'Training schedule details for SK Tape Ball Academy. Unprovided details are marked To be confirmed.',
  '/matches':
    'Match and event information published by SK Tape Ball Academy.',
  '/achievements':
    'Achievements and player highlights published by SK Tape Ball Academy.',
  '/gallery':
    'Training session visuals and academy highlights from SK Tape Ball Academy.',
  '/reviews':
    'Verified player and guardian reviews published for SK Tape Ball Academy.',
  '/updates':
    'Official announcements, training updates, and academy notices published by SK Tape Ball Academy.',
  '/admissions':
    'Admission information for SK Tape Ball Academy. Unprovided details are marked To be confirmed.',
  '/fees':
    'Fee information for SK Tape Ball Academy. Unprovided details are marked To be confirmed.',
  '/faqs':
    'Answers to common questions on admissions, training disciplines, schedules, and academy policies.',
  '/contact':
    'Contact information for SK Tape Ball Academy. Unprovided details are marked To be confirmed.',
  '/privacy-policy':
    'Privacy Policy for SK Tape Ball Academy. The policy text is awaiting academy confirmation.',
  '/privacy':
    'Privacy Policy for SK Tape Ball Academy. The policy text is awaiting academy confirmation.',
  '/terms':
    'Terms and Conditions for SK Tape Ball Academy. The policy text is awaiting academy confirmation.',
  '/register':
    'Submit a student admission inquiry to SK Tape Ball Academy with guardian consent where required.',
  '/login': 'Sign in to the SK Tape Ball Academy member and guardian portal.',
  '/forgot-password': 'Password recovery instructions for SK Tape Ball Academy member accounts.',
  '/reset-password': 'Set a new password for your SK Tape Ball Academy account.',
  '/registration-confirmation':
    'Registration confirmation for SK Tape Ball Academy.',
  '/application-status':
    'Check the status of an SK Tape Ball Academy registration application.',
};

const DEFAULT_DESCRIPTION =
  'SK Tape Ball Academy — Where Dreams Meet Opportunities. Structured tape ball cricket coaching in Sabzazar, Lahore.';

const KNOWN_APP_PATHS = new Set([
  '/',
  '/about',
  '/programs',
  '/coaches',
  '/facilities',
  '/schedule',
  '/matches',
  '/achievements',
  '/gallery',
  '/reviews',
  '/updates',
  '/blog',
  '/admissions',
  '/fees',
  '/faqs',
  '/privacy-policy',
  '/privacy',
  '/terms',
  '/admission-policy',
  '/refund-policy',
  '/child-safety',
  '/photography-consent',
  '/contact',
  '/register',
  '/registration-confirmation',
  '/application-status',
  '/login',
  '/forgot-password',
  '/reset-password',
  '/maintenance-preview',
  '/sk-portal',
  '/sk-portal/login',
]);

function isKnownAppPath(pathname: string): boolean {
  const normalizedPath = pathname === '/' ? '/' : pathname.replace(/\/+$/, '');
  return (
    KNOWN_APP_PATHS.has(normalizedPath) ||
    /^\/(?:programs|coaches|matches|players)\/[^/]+$/.test(normalizedPath) ||
    /^\/sk-portal\/(?:students|coaches|programs|batches|schedules|schedule|admissions|fees|attendance|matches|achievements|gallery|reviews|testimonials|blog|website-content|reports|maintenance|settings)$/.test(normalizedPath)
  );
}

function upsertMetaTag(attr: 'name' | 'property', key: string, content: string) {
  let tag = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attr, key);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function upsertCanonical(url: string) {
  let link = document.head.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', url);
}

export function RouteSeoSync() {
  const { pathname } = useLocation();
  const { state } = useAcademyState();

  useEffect(() => {
    const legalDocument = state.legalDocuments.find(
      (document) => document.routePath === pathname ||
        (pathname === '/privacy' && document.slug === 'privacy-policy'),
    );
    const legalDraft = Boolean(
      legalDocument &&
        (!legalDocument.published ||
          !legalDocument.content.trim() ||
          legalDocument.content.trim().toLowerCase() === 'to be confirmed'),
    );
    const isAdminOrSensitive =
      pathname.startsWith('/sk-portal') ||
      pathname.startsWith('/admin') ||
      pathname === '/maintenance-preview' ||
      pathname === '/reset-password' ||
      pathname === '/register' ||
      pathname === '/application-status' ||
      pathname === '/registration-confirmation' ||
      pathname === '/login' ||
      pathname === '/forgot-password';
    const isUnknownRoute = !isKnownAppPath(pathname);

    const description = ROUTE_DESCRIPTIONS[pathname] ?? DEFAULT_DESCRIPTION;
    const configuredSiteUrl = import.meta.env.VITE_PUBLIC_SITE_URL?.trim();
    let canonicalOrigin = '';
    try {
      if (configuredSiteUrl) {
        const parsed = new URL(configuredSiteUrl);
        if (parsed.protocol === 'https:' && parsed.pathname === '/') {
          canonicalOrigin = parsed.origin;
        }
      } else if (
        window.location.protocol === 'https:' &&
        window.location.hostname !== 'localhost' &&
        window.location.hostname !== '127.0.0.1'
      ) {
        canonicalOrigin = window.location.origin;
      }
    } catch {
      canonicalOrigin = '';
    }
    const canonicalUrl = canonicalOrigin ? `${canonicalOrigin}${pathname}` : '';

    upsertMetaTag('name', 'description', description);
    upsertMetaTag('property', 'og:description', description);
    upsertMetaTag('name', 'twitter:description', description);
    upsertMetaTag('property', 'og:title', document.title);
    upsertMetaTag('name', 'twitter:title', document.title);
    if (canonicalUrl) {
      upsertMetaTag('property', 'og:url', canonicalUrl);
      upsertMetaTag('property', 'og:image', `${canonicalOrigin}/social-preview.jpg`);
      upsertMetaTag('name', 'twitter:image', `${canonicalOrigin}/social-preview.jpg`);
      upsertCanonical(canonicalUrl);
    } else {
      document.head.querySelector('meta[property="og:url"]')?.remove();
      document.head.querySelector('link[rel="canonical"]')?.remove();
    }

    const verificationToken = import.meta.env.VITE_GOOGLE_SITE_VERIFICATION?.trim();
    if (verificationToken) {
      upsertMetaTag('name', 'google-site-verification', verificationToken);
    } else {
      document.head.querySelector('meta[name="google-site-verification"]')?.remove();
    }
    upsertMetaTag(
      'name',
      'robots',
      isAdminOrSensitive || legalDraft || isUnknownRoute ? 'noindex, nofollow' : 'index, follow',
    );
  }, [pathname, state.legalDocuments]);

  return null;
}
