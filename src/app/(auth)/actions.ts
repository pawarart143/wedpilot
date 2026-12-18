'use server';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { formToObject, zodErrors, type ActionState } from '@/lib/validation';

const creds = z.object({ email: z.email('Enter a valid email'), password: z.string().min(8, 'At least 8 characters') });

export async function signIn(_: ActionState, fd: FormData): Promise<ActionState> {
  const values = formToObject(fd);
  const p = creds.safeParse(values);
  if (!p.success) return { fieldErrors: zodErrors(p.error), values };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(p.data);
  if (error) return { error: 'Email or password is incorrect.', values };
  const next = values.next?.startsWith('/') && !values.next.startsWith('//') ? values.next : '/dashboard';
  redirect(next);
}

export async function signUp(_: ActionState, fd: FormData): Promise<ActionState> {
  const values = formToObject(fd);
  const p = creds.extend({ full_name: z.string().trim().min(2, 'Enter your name') }).safeParse(values);
  if (!p.success) return { fieldErrors: zodErrors(p.error), values };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({ email: p.data.email, password: p.data.password, options: { data: { full_name: p.data.full_name } } });
  if (error) return { error: error.message, values };
  if (!data.session) return { ok: true }; // email confirmation required
  redirect('/onboarding');
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/login');
}
