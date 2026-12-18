'use server';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { formToObject, orgSchema, zodErrors, type ActionState } from '@/lib/validation';

export async function createOrganization(_: ActionState, fd: FormData): Promise<ActionState> {
  const values = formToObject(fd);
  const p = orgSchema.safeParse(values);
  if (!p.success) return { fieldErrors: zodErrors(p.error), values };
  const supabase = await createClient();
  const { error } = await supabase.rpc('create_organization', { p_name: p.data.name, p_currency: p.data.currency });
  if (error) return { error: error.message, values };
  redirect('/dashboard');
}
