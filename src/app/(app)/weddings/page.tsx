import Link from 'next/link';
import { Badge, Card, Empty, Progress, buttonClass } from '@/components/ui';
import { requireOrg } from '@/lib/session';
import { progressOf } from '@/lib/data';
import { WEDDING_STATUS, label } from '@/lib/constants';
import { countdown, fmtDate } from '@/lib/utils';

export default async function Weddings({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const { q, status } = await searchParams;
  const { supabase } = await requireOrg();
  let query = supabase.from('weddings').select('id, name, wedding_date, venue, city, status, tasks(status)').order('wedding_date');
  if (status && (WEDDING_STATUS as readonly string[]).includes(status)) query = query.eq('status', status);
  if (q) query = query.or(`name.ilike.%${q.replace(/[%,()]/g, '')}%,city.ilike.%${q.replace(/[%,()]/g, '')}%,venue.ilike.%${q.replace(/[%,()]/g, '')}%`);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-3xl font-extrabold">Weddings</h1>
        <Link href="/weddings/new" className={buttonClass('primary')}>New wedding</Link>
      </div>
      <form className="flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Search couple, city, venue" className="min-h-10 flex-1 rounded-xl border border-line bg-white px-3" />
        <select name="status" defaultValue={status ?? ''} className="min-h-10 rounded-xl border border-line bg-white px-3">
          <option value="">All statuses</option>{WEDDING_STATUS.map((s) => <option key={s} value={s}>{label(s)}</option>)}
        </select>
        <button className={buttonClass()}>Filter</button>
      </form>
      {data.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((w) => (
            <Link key={w.id} href={`/weddings/${w.id}`}>
              <Card className="flex h-full flex-col gap-3 transition hover:-translate-y-0.5">
                <div className="flex justify-between"><span className="text-xs font-bold text-primary">{countdown(w.wedding_date)}</span><Badge value={w.status} /></div>
                <div><div className="font-serif text-2xl font-bold">{w.name}</div><div className="text-sm text-muted">{fmtDate(w.wedding_date)} · {[w.venue, w.city].filter(Boolean).join(', ')}</div></div>
                <Progress value={progressOf(w.tasks ?? [])} />
              </Card>
            </Link>
          ))}
        </div>
      ) : <Card><Empty title={q || status ? 'No weddings match' : 'No weddings yet'} text="Each wedding gets its own workspace." /></Card>}
    </div>
  );
}
