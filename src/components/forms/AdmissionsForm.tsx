'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { PROGRAMS } from '@/lib/constants';

const schema = z.object({
  fullName: z.string().min(2, 'Full name is required'),
  parentName: z.string().optional(),
  age: z.string().optional(),
  phone: z.string().min(7, 'Contact number is required'),
  email: z.string().email().optional().or(z.literal('')),
  program: z.string().min(1, 'Select a program'),
  message: z.string().optional(),
  consent: z.boolean().refine((v) => v === true, 'You must accept the privacy policy'),
});

type Values = z.infer<typeof schema>;

export function AdmissionsForm() {
  const [loading, setLoading] = useState(false);
  const [program, setProgram] = useState('');
  const { register, handleSubmit, setValue, reset, formState: { errors } } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { consent: false, age: '' } });
  async function onSubmit(values: Values) {
    setLoading(true);
    try {
      const res = await fetch('/api/admissions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...values, age: values.age ? Number(values.age) : undefined, program }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to submit');
      toast.success('Inquiry submitted. The academy will contact you.');
      reset();
      setProgram('');
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Something went wrong'); }
    finally { setLoading(false); }
  }
  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div><Label htmlFor="fullName">Student Full Name</Label><Input id="fullName" {...register('fullName')} />{errors.fullName && <p className="mt-1 text-sm text-destructive">{errors.fullName.message}</p>}</div>
        <div><Label htmlFor="parentName">Parent/Guardian Name (optional)</Label><Input id="parentName" {...register('parentName')} /></div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div><Label htmlFor="age">Age</Label><Input id="age" type="number" min={4} max={60} {...register('age')} />{errors.age && <p className="mt-1 text-sm text-destructive">{errors.age.message}</p>}</div>
        <div><Label htmlFor="phone">Contact Number</Label><Input id="phone" {...register('phone')} />{errors.phone && <p className="mt-1 text-sm text-destructive">{errors.phone.message}</p>}</div>
      </div>
      <div><Label htmlFor="email">Email (optional)</Label><Input id="email" type="email" {...register('email')} />{errors.email && <p className="mt-1 text-sm text-destructive">{errors.email.message}</p>}</div>
      <div>
        <Label>Preferred Training Program</Label>
        <Select value={program} onValueChange={(v) => { if (v) { setProgram(v); setValue('program', v, { shouldValidate: true }); } }}>
          <SelectTrigger><SelectValue placeholder="Select a program" /></SelectTrigger>
          <SelectContent>{PROGRAMS.map((p) => <SelectItem key={p.slug} value={p.title}>{p.title}</SelectItem>)}</SelectContent>
        </Select>
        {errors.program && <p className="mt-1 text-sm text-destructive">{errors.program.message}</p>}
      </div>
      <div><Label htmlFor="message">Additional Message (optional)</Label><Textarea id="message" rows={4} {...register('message')} /></div>
      <div className="flex items-start gap-2"><input id="consent" type="checkbox" className="mt-1" {...register('consent')} /><Label htmlFor="consent" className="text-sm">I consent to the academy&apos;s privacy policy and agree to be contacted regarding this inquiry.</Label></div>
      {errors.consent && <p className="text-sm text-destructive">{errors.consent.message}</p>}
      <Button type="submit" disabled={loading}>{loading ? 'Submitting...' : 'Submit Inquiry'}</Button>
    </form>
  );
}
