import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return <div className="mx-auto max-w-md px-4 py-24 text-center"><h1 className="text-6xl font-bold text-primary">404</h1><p className="mt-3 text-muted-foreground">The page you are looking for does not exist.</p><Button render={<Link href="/" />} className="mt-6">Go Home</Button></div>;
}
