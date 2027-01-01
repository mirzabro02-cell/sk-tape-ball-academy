import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Gallery', description: 'Photo and video gallery of SK Tape Ball Academy.' };

export default function GalleryLayout({ children }: { children: React.ReactNode }) { return children; }
