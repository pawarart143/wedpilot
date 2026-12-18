import { Card } from '@/components/ui';
import { requireOrg } from '@/lib/session';
import { label } from '@/lib/constants';

export default async function Templates() {
  const { supabase } = await requireOrg();
  const { data, error } = await supabase.from('checklist_templates').select('id, name, description, is_system, checklist_template_tasks(title, category, offset_days, position)').order('is_system', { ascending: false }).order('name');
  if (error) throw new Error(error.message);
  return (
    <div className="flex flex-col gap-6">
      <div><h1 className="text-3xl font-extrabold">Checklist templates</h1><p className="text-muted">Built-in templates cover every phase from 12 months before to after the wedding. Custom template editing ships in Phase 2.</p></div>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {data.map((t) => (
          <Card key={t.id}>
            <div className="flex justify-between gap-2"><h2 className="font-bold">{t.name}</h2><span className="text-xs font-bold text-muted">{t.is_system ? 'Built-in' : 'Custom'}</span></div>
            <p className="text-sm text-muted">{t.description}</p>
            <details className="mt-2 text-sm"><summary className="cursor-pointer font-semibold">{t.checklist_template_tasks.length} tasks</summary>
              <ul className="mt-2 max-h-60 list-disc overflow-auto pl-5">{[...t.checklist_template_tasks].sort((a, b) => a.position - b.position).map((x) => <li key={x.position}>{x.title} <span className="text-muted">· {label(x.category)}</span></li>)}</ul>
            </details>
          </Card>
        ))}
      </div>
    </div>
  );
}
