import type { AdminLegalDocument } from '@/src/types/admin';

export const DEFAULT_LEGAL_DOCUMENTS: AdminLegalDocument[] = [
  {
    slug: 'privacy-policy',
    routePath: '/privacy-policy',
    title: 'Privacy Policy',
    shortLabel: 'Privacy Policy',
    summary: 'To be confirmed',
    content: 'To be confirmed',
    published: false,
  },
  {
    slug: 'terms',
    routePath: '/terms',
    title: 'Terms & Conditions',
    shortLabel: 'Terms & Conditions',
    summary: 'To be confirmed',
    content: 'To be confirmed',
    published: false,
  },
  {
    slug: 'admission-policy',
    routePath: '/admission-policy',
    title: 'Admission Policy',
    shortLabel: 'Admission Policy',
    summary: 'To be confirmed',
    content: 'To be confirmed',
    published: false,
  },
  {
    slug: 'refund-policy',
    routePath: '/refund-policy',
    title: 'Refund Policy',
    shortLabel: 'Refund Policy',
    summary: 'To be confirmed',
    content: 'To be confirmed',
    published: false,
  },
  {
    slug: 'child-safety',
    routePath: '/child-safety',
    title: 'Child Safety Policy',
    shortLabel: 'Child Safety',
    summary: 'To be confirmed',
    content: 'To be confirmed',
    published: false,
  },
  {
    slug: 'photography-consent',
    routePath: '/photography-consent',
    title: 'Photography & Media Consent Policy',
    shortLabel: 'Photography Consent',
    summary: 'To be confirmed',
    content: 'To be confirmed',
    published: false,
  },
];

export const LEGAL_DOCUMENTS = DEFAULT_LEGAL_DOCUMENTS;
