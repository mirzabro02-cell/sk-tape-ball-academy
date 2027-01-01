'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';

const schema = z.object({
  name: z.string().min(2, 'Name is required'),
  email: z.string().email('Valid email required'),
  phone: z.string().optional(),
  subject: z.string().optional(),
  message: z.string().min(10, 'Message must be at least 10 characters'),
});

type Values = z.infer<typeof schema>;

export function ContactForm() {
  const [loading, setLoading] = useState(false);
  const { register, handleSubmit, reset, formState: { errors } } = useForm<Values>({ resolver: zodResolver(schema) });
  async function onSubmit(values: Values) {
    setLoading(true);
    try {
      const res = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(values) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send');
      toast.success('Message sent. We will get back to you soon.');
      reset();
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Something went wrong'); }
    finally { setLoading(false); }
  }
  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div><Label htmlFor="name">Name</Label><Input id="name" {...register('name')} />{errors.name && <p className="mt-1 text-sm text-destructive">{errors.name.message}</p>}</div>
      <div><Label htmlFor="email">Email</Label><Input id="email" type="email" {...register('email')} />{errors.email && <p className="mt-1 text-sm text-destructive">{errors.email.message}</p>}</div>
      <div><Label htmlFor="phone">Phone (optional)</Label><Input id="phone" {...register('phone')} /></div>
      <div><Label htmlFor="subject">Subject (optional)</Label><Input id="subject" {...register('subject')} /></div>
      <div><Label htmlFor="message">Message</Label><Textarea id="message" rows={5} {...register('message')} />{errors.message && <p className="mt-1 text-sm text-destructive">{errors.message.message}</p>}</div>
      <Button type="submit" disabled={loading}>{loading ? 'Sending...' : 'Send Message'}</Button>
    </form>
  );
}
