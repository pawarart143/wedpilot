'use client';
import { useActionState } from 'react';
import { Card, Field, Input, Select } from '@/components/ui';
import { SubmitButton } from '@/components/submit-button';
import { CURRENCIES } from '@/lib/constants';
import { createOrganization } from './actions';

export function OnboardingForm() {
  const [state, action] = useActionState(createOrganization, {});
  const e = state.fieldErrors ?? {};
  return (
    <Card className="mx-auto mt-[10vh] max-w-lg p-8">
      <h1 className="font-serif text-4xl font-bold">Welcome to WedPilot</h1>
      <p className="mb-6 mt-1 text-muted">Set up your wedding planning company. You become its Super Admin.</p>
      <form action={action} className="flex flex-col gap-4" noValidate>
        <Field label="Company name" name="name" error={e.name} required><Input name="name" defaultValue={state.values?.name} /></Field>
        <Field label="Currency" name="currency"><Select name="currency" options={CURRENCIES.map((c) => ({ value: c, label: c }))} defaultValue={state.values?.currency ?? 'INR'} /></Field>
        {state.error && <p className="rounded-xl bg-red-50 p-3 text-sm text-danger">{state.error}</p>}
        <SubmitButton pending="Creating workspace…">Create workspace</SubmitButton>
      </form>
    </Card>
  );
}
