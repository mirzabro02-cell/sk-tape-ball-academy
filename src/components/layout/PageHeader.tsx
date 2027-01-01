import { cn } from '@/lib/utils';

export function PageHeader({ title, description, className }: { title: string; description?: string; className?: string }) {
  return (
    <section className={cn('border-b border-border bg-muted/30', className)}>
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
        {description ? <p className="mt-3 max-w-2xl text-base text-muted-foreground">{description}</p> : null}
      </div>
    </section>
  );
}
