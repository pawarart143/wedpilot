import { notFound } from 'next/navigation';
import { requireOrg } from '@/lib/session';
import type { Wedding } from '@/lib/data';
import { saveWedding } from '../../actions';
import { WeddingForm } from '../../wedding-form';

export default async function EditWedding({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireOrg();
  const { data } = await supabase.from('weddings').select('*').eq('id', id).maybeSingle();
  if (!data) notFound();
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-6 text-3xl font-extrabold">Edit wedding</h1>
      <WeddingForm action={saveWedding.bind(null, id)} wedding={data as Wedding} />
    </div>
  );
}
