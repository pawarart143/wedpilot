import 'server-only';
import { requireOrg } from './session';
import { ymd } from './utils';

export type Wedding = { id: string; name: string; bride_name: string; groom_name: string; wedding_date: string; end_date: string | null; venue: string | null; city: string | null; budget: number; guest_count: number | null; theme: string | null; status: string; bride_phone: string | null; groom_phone: string | null; family_contacts: string | null; special_instructions: string | null };
export type Task = { id: string; wedding_id: string; title: string; description: string | null; category: string; priority: string; status: string; start_date: string | null; due_date: string | null; progress: number; client_visible: boolean; weddings?: { name: string } | null };

export const isOpen = (t: Pick<Task, 'status'>) => t.status !== 'completed' && t.status !== 'cancelled';
export const isOverdue = (t: Pick<Task, 'status' | 'due_date'>) => isOpen(t) && !!t.due_date && t.due_date < ymd();

/** Wedding progress = share of non-cancelled tasks that are completed. */
export function progressOf(tasks: Pick<Task, 'status'>[]) {
  const live = tasks.filter((t) => t.status !== 'cancelled');
  return live.length ? Math.round((live.filter((t) => t.status === 'completed').length / live.length) * 100) : 0;
}

export async function loadDashboard() {
  const { supabase, org } = await requireOrg();
  const [weddings, tasks, vendors, activity] = await Promise.all([
    supabase.from('weddings').select('id, name, wedding_date, city, status, budget').order('wedding_date'),
    supabase.from('tasks').select('id, wedding_id, title, status, priority, due_date, weddings(name)').order('due_date', { nullsFirst: false }),
    supabase.from('vendors').select('id', { count: 'exact', head: true }),
    supabase.from('activity_logs').select('id, action, entity, summary, created_at').order('created_at', { ascending: false }).limit(12),
  ]);
  for (const r of [weddings, tasks, activity]) if (r.error) throw new Error(r.error.message);
  return { org, weddings: weddings.data ?? [], tasks: (tasks.data ?? []) as unknown as Task[], vendorCount: vendors.count ?? 0, activity: activity.data ?? [] };
}
