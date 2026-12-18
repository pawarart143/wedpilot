import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Badge, Card, Empty, Progress, buttonClass } from '@/components/ui';
import { ConfirmButton } from '@/components/confirm-button';
import { requireOrg } from '@/lib/session';
import { can, TASK_CATEGORY, TASK_PRIORITY, TASK_STATUS, label } from '@/lib/constants';
import { isOverdue, progressOf, type Task, type Wedding } from '@/lib/data';
import { countdown, fmtDate, money } from '@/lib/utils';
import { applyTemplate, deleteWedding } from '../actions';
import { NewTaskForm, TaskRow } from './tasks';

type SP = { status?: string; priority?: string; category?: string; q?: string };

export default async function WeddingWorkspace({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const { supabase, org, role } = await requireOrg();
  const [{ data: w }, { data: tasksAll }, { data: templates }, { data: events }] = await Promise.all([
    supabase.from('weddings').select('*').eq('id', id).maybeSingle(),
    supabase.from('tasks').select('*').eq('wedding_id', id).order('due_date', { nullsFirst: false }),
    supabase.from('checklist_templates').select('id, name').order('is_system', { ascending: false }),
    supabase.from('events').select('id, name, event_date, start_time, venue').eq('wedding_id', id).order('event_date'),
  ]);
  if (!w) notFound();
  const wedding = w as Wedding;
  const all = (tasksAll ?? []) as Task[];
  const tasks = all.filter((t) => (!sp.status || (sp.status === 'overdue' ? isOverdue(t) : t.status === sp.status)) && (!sp.priority || t.priority === sp.priority) && (!sp.category || t.category === sp.category) && (!sp.q || t.title.toLowerCase().includes(sp.q.toLowerCase())));
  const progress = progressOf(all);
  const done = all.filter((t) => t.status === 'completed').length;
  return (
    <div className="flex flex-col gap-6">
      <section className="grid items-center gap-6 rounded-3xl bg-ink p-6 text-white sm:grid-cols-[1fr_auto]">
        <div>
          <div className="flex items-center gap-2 text-sm"><Badge value={wedding.status} /><span className="text-white/70">{countdown(wedding.wedding_date)}</span></div>
          <h1 className="mt-1 font-serif text-4xl font-bold">{wedding.name}</h1>
          <p className="mt-2 text-white/80">{fmtDate(wedding.wedding_date)}{wedding.end_date && wedding.end_date !== wedding.wedding_date ? ` – ${fmtDate(wedding.end_date)}` : ''} · {[wedding.venue, wedding.city].filter(Boolean).join(', ')}{wedding.guest_count ? ` · ${wedding.guest_count} guests` : ''}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href={`/weddings/${id}/edit`} className={buttonClass('secondary', 'min-h-8 text-ink')}>Edit details</Link>
            {can(role, 'createWeddings') && <ConfirmButton className="text-red-300" title={`Delete ${wedding.name}?`} message="This deletes the wedding and all of its tasks, events, vendors bookings, guests and documents. This cannot be undone." action={deleteWedding.bind(null, id)} />}
          </div>
        </div>
        <div className="text-center"><div className="text-5xl font-extrabold">{progress}%</div><div className="text-sm text-white/70">{done} of {all.filter((t) => t.status !== 'cancelled').length} tasks</div></div>
      </section>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <h2 className="mb-3 font-bold">Details</h2>
          <dl className="grid grid-cols-[110px_1fr] gap-x-3 gap-y-2 text-sm">
            {([['Bride', `${wedding.bride_name}${wedding.bride_phone ? ' · ' + wedding.bride_phone : ''}`], ['Groom', `${wedding.groom_name}${wedding.groom_phone ? ' · ' + wedding.groom_phone : ''}`], ['Family', wedding.family_contacts], ['Theme', wedding.theme], ['Budget', can(role, 'finance') ? money(wedding.budget, org.currency) : null], ['Instructions', wedding.special_instructions]] as const)
              .filter(([, v]) => v).map(([k, v]) => <div key={k} className="contents"><dt className="text-muted">{k}</dt><dd className="whitespace-pre-line">{v}</dd></div>)}
          </dl>
        </Card>
        <Card>
          <h2 className="mb-3 font-bold">Events & functions</h2>
          {events?.length ? events.map((e) => <div key={e.id} className="border-b border-line py-2 text-sm last:border-0"><b>{e.name}</b><div className="text-muted">{fmtDate(e.event_date)}{e.venue ? ` · ${e.venue}` : ''}</div></div>) : <Empty title="No events yet" text="Events module ships in Phase 2." />}
        </Card>
        <Card>
          <h2 className="mb-3 font-bold">Load a checklist template</h2>
          <form action={applyTemplate.bind(null, id)} className="flex flex-col gap-3">
            <select name="template_id" className="min-h-10 rounded-xl border border-line bg-white px-3">{templates?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
            <button className={buttonClass('secondary')}>Add tasks</button>
            <p className="text-xs text-muted">Due dates are set relative to the wedding date.</p>
          </form>
        </Card>
      </div>

      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold">To-do list</h2>
          <Progress value={progress} />
        </div>
        <form className="mb-4 flex flex-wrap gap-2">
          <input name="q" defaultValue={sp.q} placeholder="Search tasks" className="min-h-10 flex-1 rounded-xl border border-line px-3" />
          <select name="status" defaultValue={sp.status ?? ''} className="min-h-10 rounded-xl border border-line px-3"><option value="">Any status</option><option value="overdue">Overdue</option>{TASK_STATUS.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select>
          <select name="priority" defaultValue={sp.priority ?? ''} className="min-h-10 rounded-xl border border-line px-3"><option value="">Any priority</option>{TASK_PRIORITY.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select>
          <select name="category" defaultValue={sp.category ?? ''} className="min-h-10 rounded-xl border border-line px-3"><option value="">Any category</option>{TASK_CATEGORY.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select>
          <button className={buttonClass()}>Filter</button>
        </form>
        <NewTaskForm weddingId={id} />
        <div className="mt-4 divide-y divide-line">
          {tasks.map((t) => <TaskRow key={t.id} task={t} />)}
          {!tasks.length && <Empty title={all.length ? 'No tasks match' : 'No tasks yet'} text={all.length ? 'Change the filters.' : 'Add a task or load a template.'} />}
        </div>
      </Card>
    </div>
  );
}
