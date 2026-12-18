import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from './supabase/server';
import type { Role } from './constants';

export type Org = { id: string; name: string; currency: string; plan: string; reminder_days: number[] };

/** The signed-in user, their organization and role. Redirects when either is missing. */
export const getSession = cache(async () => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: membership } = await supabase
    .from('organization_members')
    .select('role, organizations(id, name, currency, plan, reminder_days)')
    .eq('user_id', user.id)
    .eq('active', true)
    .order('created_at')
    .limit(1)
    .maybeSingle();
  const org = (membership?.organizations ?? null) as unknown as Org | null;
  return { supabase, user, org, role: (membership?.role ?? null) as Role | null };
});

export async function requireOrg() {
  const s = await getSession();
  if (!s.org) redirect('/onboarding');
  return s as typeof s & { org: Org; role: Role };
}
