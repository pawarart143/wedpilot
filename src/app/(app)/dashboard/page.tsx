import Link from 'next/link';
import { Badge, Card, Empty, Progress, buttonClass } from '@/components/ui';
import { isOpen, isOverdue, loadDashboard, progressOf } from '@/lib/data';
import { countdown, fmtDate, ymd } from '@/lib/utils';

export default async function Dashboard() {
  const { org, weddings, tasks, vendorCount, activity } = await loadDashboard();
  const today = ymd();
  const upcoming = weddings.filter((w) => w.wedding_date >= today && !['completed', 'cancelled'].includes(w.status));
  const overdue = tasks.filter(isOverdue);
  const stats = [
    ['Total weddings', weddings.length], ['Upcoming weddings', upcoming.length],
    ['Active weddings', weddings.filter((w) => ['planning', 'in_progress'].includes(w.status)).length], ['Completed weddings', weddings.filter((w) => w.status === 'completed').length],
    ['Pending tasks', tasks.filter(isOpen).length], ['Overdue tasks', overdue.length],
    ['Completed tasks', tasks.filter((t) => t.status === 'completed').length], ['Total vendors', vendorCount],
  ] as const;
  const byWedding = (id: string) => tasks.filter((t) => t.wedding_id === id);
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-3xl font-extrabold tracking-tight">Dashboard</h1><p className="text-muted">{org.name}</p></div>
        <Link href="/weddings/new" className={buttonClass('primary')}>New wedding</Link>
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map(([l, v], i) => (
          <Card key={l} className={i === 0 ? 'bg-ink text-white' : ''}>
            <div className={`text-3xl font-extrabold ${l === 'Overdue tasks' && v ? 'text-danger' : ''}`}>{v}</div>
            <div className={`text-sm font-semibold ${i === 0 ? 'text-white/70' : 'text-muted'}`}>{l}</div>
          </Card>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <h2 className="mb-3 font-bold">Upcoming weddings</h2>
          {upcoming.length ? upcoming.slice(0, 6).map((w) => (
            <Link key={w.id} href={`/weddings/${w.id}`} className="block border-b border-line py-3 last:border-0">
              <div className="flex justify-between gap-2"><b>{w.name}</b><Badge value="high">{countdown(w.wedding_date)}</Badge></div>
              <div className="mb-1 text-xs text-muted">{fmtDate(w.wedding_date)} · {w.city}</div>
              <Progress value={progressOf(byWedding(w.id))} />
            </Link>
          )) : <Empty title="No upcoming weddings" />}
        </Card>
        <Card>
          <h2 className="mb-3 font-bold">Today’s tasks</h2>
          {tasks.filter((t) => isOpen(t) && t.due_date === today).map((t) => <TaskLine key={t.id} t={t} />)}
          {!tasks.some((t) => isOpen(t) && t.due_date === today) && <Empty title="Nothing due today" />}
        </Card>
        <Card>
          <h2 className="mb-3 font-bold">Overdue tasks</h2>
          {overdue.slice(0, 8).map((t) => <TaskLine key={t.id} t={t} />)}
          {!overdue.length && <Empty title="No overdue tasks" />}
        </Card>
        <Card>
          <h2 className="mb-3 font-bold">Wedding planning progress</h2>
          {weddings.filter((w) => w.status !== 'cancelled').map((w) => (
            <div key={w.id} className="py-2"><div className="text-sm font-semibold">{w.name}</div><Progress value={progressOf(byWedding(w.id))} /></div>
          ))}
          {!weddings.length && <Empty title="No weddings yet" />}
        </Card>
        <Card className="lg:col-span-2">
          <h2 className="mb-3 font-bold">Recent activity</h2>
          {activity.map((a) => (
            <div key={a.id} className="border-b border-line py-2 text-sm last:border-0">{a.action}d {a.entity.replace(/_/g, ' ').replace(/s$/, '')} <b>{a.summary}</b> <span className="text-xs text-muted">· {new Date(a.created_at).toLocaleString('en-IN')}</span></div>
          ))}
          {!activity.length && <Empty title="No activity yet" />}
        </Card>
      </div>
    </div>
  );
}

function TaskLine({ t }: { t: { id: string; wedding_id: string; title: string; due_date: string | null; weddings?: { name: string } | null } }) {
  return (
    <Link href={`/weddings/${t.wedding_id}`} className="block border-b border-line py-2 last:border-0">
      <div className="text-sm font-semibold">{t.title}</div>
      <div className="text-xs text-muted">{t.weddings?.name} · {fmtDate(t.due_date)}</div>
    </Link>
  );
}
