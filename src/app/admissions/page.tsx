import { PageHeader } from '@/components/layout/PageHeader';
import { AdmissionsForm } from '@/components/forms/AdmissionsForm';

export const metadata = { title: 'Admissions', description: 'Admission inquiry for SK Tape Ball Academy.' };

export default function AdmissionsPage() {
  return (
    <>
      <PageHeader title="Admissions" description="Submit an admission inquiry. This is a request, not an automatic admission." />
      <section className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <AdmissionsForm />
        <p className="mt-6 text-xs text-muted-foreground">Submitting this form does not guarantee admission. The academy will review and contact you.</p>
      </section>
    </>
  );
}
