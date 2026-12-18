'use client';
import { useActionState, useEffect, useRef, useTransition } from 'react';
import { Badge, Field, Input, Select } from '@/components/ui';
import { SubmitButton } from '@/components/submit-button';
import { ConfirmButton } from '@/components/confirm-button';
import { TASK_CATEGORY, TASK_PRIORITY, TASK_STATUS, type TaskStatus, label } from '@/lib/constants';
import { fmtDate, ymd } from '@/lib/utils';
import type { Task } from '@/lib/data';
import { createTask, deleteTask, setTaskStatus } from '../actions';

export function NewTaskForm({ weddingId }: { weddingId: string }) {
  const [state, action] = useActionState(createTask.bind(null, weddingId), {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state.ok) ref.current?.reset(); }, [state]);
  const e = state.fieldErrors ?? {};
  return (
    <form ref={ref} action={action} noValidate className="grid gap-3 rounded-2xl bg-canvas p-4 sm:grid-cols-6">
      <Field className="sm:col-span-2" label="New task" name="title" error={e.title} required><Input name="title" defaultValue={state.values?.title} placeholder="e.g. Book mehendi artist" /></Field>
      <Field label="Category" name="category"><Select name="category" options={TASK_CATEGORY} defaultValue="other" /></Field>
      <Field label="Priority" name="priority"><Select name="priority" options={TASK_PRIORITY} defaultValue="medium" /></Field>
      <Field label="Due date" name="due_date" error={e.due_date}><Input name="due_date" type="date" /></Field>
      <div className="flex items-end"><SubmitButton className="w-full">Add task</SubmitButton></div>
      {state.error && <p className="text-sm text-danger sm:col-span-6">{state.error}</p>}
    </form>
  );
}

export function TaskRow({ task }: { task: Task }) {
  const [pending, start] = useTransition();
  const overdue = task.status !== 'completed' && task.status !== 'cancelled' && !!task.due_date && task.due_date < ymd();
  const update = (s: TaskStatus) => start(() => setTaskStatus(task.id, task.wedding_id, s));
  return (
    <div className={`flex flex-wrap items-center gap-3 py-3 ${pending ? 'opacity-50' : ''}`}>
      <input type="checkbox" aria-label="Completed" className="size-5 accent-primary" checked={task.status === 'completed'} onChange={(e) => update(e.target.checked ? 'completed' : 'in_progress')} />
      <div className="min-w-0 flex-1">
        <div className={`font-semibold ${task.status === 'completed' ? 'text-muted line-through' : ''}`}>{task.title}</div>
        <div className="text-xs text-muted">{label(task.category)}{task.due_date ? ` · due ${fmtDate(task.due_date)}` : ''}</div>
      </div>
      {overdue && <Badge value="overdue">Overdue</Badge>}
      <Badge value={task.priority} />
      <select aria-label="Status" value={task.status} onChange={(e) => update(e.target.value as TaskStatus)} className="min-h-9 rounded-lg border border-line bg-white px-2 text-sm">
        {TASK_STATUS.map((s) => <option key={s} value={s}>{label(s)}</option>)}
      </select>
      <ConfirmButton title="Delete task?" message={`“${task.title}” will be deleted.`} action={() => deleteTask(task.id, task.wedding_id)} />
    </div>
  );
}
