'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireOrg } from '@/lib/session';
import { can, TASK_STATUS, type TaskStatus } from '@/lib/constants';
import { planOf } from '@/lib/billing/plans';
import { formToObject, taskSchema, weddingSchema, zodErrors, type ActionState } from '@/lib/validation';

export async function saveWedding(id: string | null, _: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, org, role, user } = await requireOrg();
  const values = formToObject(fd);
  const p = weddingSchema.safeParse(values);
  if (!p.success) return { fieldErrors: zodErrors(p.error), values };
  if (id) {
    const { error } = await supabase.from('weddings').update(p.data).eq('id', id);
    if (error) return { error: error.message, values };
    revalidatePath(`/weddings/${id}`);
    redirect(`/weddings/${id}`);
  }
  if (!can(role, 'createWeddings')) return { error: 'Your role cannot create weddings.', values };
  const { count } = await supabase.from('weddings').select('id', { count: 'exact', head: true }).not('status', 'in', '(completed,cancelled)');
  const plan = planOf(org.plan);
  if ((count ?? 0) >= plan.activeWeddings) return { error: `The ${plan.name} plan allows ${plan.activeWeddings} active weddings. Upgrade to add more.`, values };
  const { data, error } = await supabase.from('weddings').insert({ ...p.data, organization_id: org.id, planner_id: user.id, created_by: user.id }).select('id').single();
  if (error) return { error: error.message, values };
  await supabase.from('wedding_members').insert({ wedding_id: data.id, user_id: user.id, organization_id: org.id });
  if (values.template_id) {
    const { error: tErr } = await supabase.rpc('apply_template', { p_wedding: data.id, p_template: values.template_id, p_assignee: user.id });
    if (tErr) return { error: `Wedding created, but the checklist failed: ${tErr.message}` };
  }
  revalidatePath('/weddings');
  redirect(`/weddings/${data.id}`);
}

export async function deleteWedding(id: string) {
  const { supabase, role } = await requireOrg();
  if (!can(role, 'createWeddings')) throw new Error('Your role cannot delete weddings.');
  const { error } = await supabase.from('weddings').delete().eq('id', id);
  if (error) throw new Error(error.message);
  revalidatePath('/weddings');
  redirect('/weddings');
}

export async function applyTemplate(weddingId: string, fd: FormData) {
  const { supabase, user } = await requireOrg();
  const templateId = String(fd.get('template_id') ?? '');
  if (!templateId) return;
  const { error } = await supabase.rpc('apply_template', { p_wedding: weddingId, p_template: templateId, p_assignee: user.id });
  if (error) throw new Error(error.message);
  revalidatePath(`/weddings/${weddingId}`);
}

export async function createTask(weddingId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, org, user } = await requireOrg();
  const values = formToObject(fd);
  const p = taskSchema.safeParse(values);
  if (!p.success) return { fieldErrors: zodErrors(p.error), values };
  const { data, error } = await supabase.from('tasks').insert({ ...p.data, wedding_id: weddingId, organization_id: org.id, created_by: user.id }).select('id').single();
  if (error) return { error: error.message, values };
  await supabase.from('task_assignees').insert({ task_id: data.id, user_id: user.id, organization_id: org.id });
  revalidatePath(`/weddings/${weddingId}`);
  return { ok: true };
}

export async function setTaskStatus(taskId: string, weddingId: string, status: TaskStatus) {
  if (!TASK_STATUS.includes(status)) throw new Error('Invalid status');
  const { supabase } = await requireOrg();
  const { error } = await supabase.from('tasks').update({ status }).eq('id', taskId);
  if (error) throw new Error(error.message);
  revalidatePath(`/weddings/${weddingId}`);
  revalidatePath('/dashboard');
}

export async function deleteTask(taskId: string, weddingId: string) {
  const { supabase } = await requireOrg();
  const { error } = await supabase.from('tasks').delete().eq('id', taskId);
  if (error) throw new Error(error.message);
  revalidatePath(`/weddings/${weddingId}`);
}
