import { requireOrg } from '@/lib/session';
import { saveWedding } from '../actions';
import { WeddingForm } from '../wedding-form';

export default async function NewWedding() {
  const { supabase } = await requireOrg();
  const { data: templates } = await supabase.from('checklist_templates').select('id, name, is_system').order('is_system', { ascending: false }).order('name');
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-6 text-3xl font-extrabold">New wedding project</h1>
      <WeddingForm action={saveWedding.bind(null, null)} templates={templates ?? []} />
    </div>
  );
}
