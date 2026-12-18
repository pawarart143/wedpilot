'use client';
import { useActionState } from 'react';
import { Card, Field, Input, Select, Textarea } from '@/components/ui';
import { SubmitButton } from '@/components/submit-button';
import { WEDDING_STATUS } from '@/lib/constants';
import type { ActionState } from '@/lib/validation';
import type { Wedding } from '@/lib/data';

export function WeddingForm({ action, wedding, templates }: { action: (s: ActionState, fd: FormData) => Promise<ActionState>; wedding?: Wedding; templates?: { id: string; name: string }[] }) {
  const [state, formAction] = useActionState(action, {});
  const e = state.fieldErrors ?? {};
  const v = (k: keyof Wedding) => state.values?.[k] ?? (wedding?.[k] as string | number | null | undefined)?.toString() ?? '';
  return (
    <form action={formAction} noValidate>
      <Card className="grid gap-4 sm:grid-cols-2">
        <h2 className="text-xs font-bold uppercase text-primary sm:col-span-2">Couple</h2>
        <Field className="sm:col-span-2" label="Wedding project name" name="name" error={e.name} required><Input name="name" defaultValue={v('name')} placeholder="e.g. Ananya & Rohan" /></Field>
        <Field label="Bride name" name="bride_name" error={e.bride_name} required><Input name="bride_name" defaultValue={v('bride_name')} /></Field>
        <Field label="Groom name" name="groom_name" error={e.groom_name} required><Input name="groom_name" defaultValue={v('groom_name')} /></Field>
        <Field label="Bride contact number" name="bride_phone" error={e.bride_phone}><Input name="bride_phone" type="tel" defaultValue={v('bride_phone')} /></Field>
        <Field label="Groom contact number" name="groom_phone" error={e.groom_phone}><Input name="groom_phone" type="tel" defaultValue={v('groom_phone')} /></Field>
        <Field className="sm:col-span-2" label="Family contact details" name="family_contacts"><Textarea name="family_contacts" defaultValue={v('family_contacts')} /></Field>
        <h2 className="mt-2 text-xs font-bold uppercase text-primary sm:col-span-2">Wedding details</h2>
        <Field label="Wedding date" name="wedding_date" error={e.wedding_date} required><Input name="wedding_date" type="date" defaultValue={v('wedding_date')} /></Field>
        <Field label="Wedding end date" name="end_date" error={e.end_date}><Input name="end_date" type="date" defaultValue={v('end_date')} /></Field>
        <Field label="Venue" name="venue"><Input name="venue" defaultValue={v('venue')} /></Field>
        <Field label="City" name="city"><Input name="city" defaultValue={v('city')} /></Field>
        <Field label="Budget" name="budget" error={e.budget}><Input name="budget" type="number" min={0} step="any" defaultValue={v('budget')} /></Field>
        <Field label="Number of guests" name="guest_count" error={e.guest_count}><Input name="guest_count" type="number" min={0} defaultValue={v('guest_count')} /></Field>
        <Field label="Theme" name="theme"><Input name="theme" defaultValue={v('theme')} /></Field>
        <Field label="Status" name="status"><Select name="status" options={WEDDING_STATUS} defaultValue={v('status') || 'planning'} /></Field>
        <Field className="sm:col-span-2" label="Special instructions" name="special_instructions"><Textarea name="special_instructions" defaultValue={v('special_instructions')} /></Field>
        {templates && (
          <Field className="sm:col-span-2" label="Start from a checklist template" name="template_id">
            <Select name="template_id" defaultValue={templates[0]?.id ?? ''} options={[{ value: '', label: 'No template' }, ...templates.map((t) => ({ value: t.id, label: t.name }))]} />
          </Field>
        )}
        {state.error && <p className="rounded-xl bg-red-50 p-3 text-sm text-danger sm:col-span-2">{state.error}</p>}
        <div className="flex justify-end sm:col-span-2"><SubmitButton>{wedding ? 'Save changes' : 'Create wedding'}</SubmitButton></div>
      </Card>
    </form>
  );
}
