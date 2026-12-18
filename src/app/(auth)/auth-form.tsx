'use client';
import Link from 'next/link';
import { useActionState } from 'react';
import { Card, Field, Input } from '@/components/ui';
import { SubmitButton } from '@/components/submit-button';
import type { ActionState } from '@/lib/validation';

export function AuthForm({ mode, action, next }: { mode: 'login' | 'signup'; action: (s: ActionState, fd: FormData) => Promise<ActionState>; next?: string }) {
  const [state, formAction] = useActionState(action, {});
  const e = state.fieldErrors ?? {};
  if (mode === 'signup' && state.ok) return <Card className="mx-auto mt-24 max-w-md text-center"><h1 className="font-serif text-3xl">Check your email</h1><p className="mt-2 text-muted">Click the link we sent to confirm your account, then sign in.</p></Card>;
  return (
    <Card className="mx-auto mt-[12vh] max-w-md p-8">
      <h1 className="font-serif text-4xl font-bold">WedPilot</h1>
      <p className="mb-6 mt-1 text-muted">{mode === 'login' ? 'Sign in to your planning workspace.' : 'Create your account.'}</p>
      <form action={formAction} className="flex flex-col gap-4" noValidate>
        <input type="hidden" name="next" value={next ?? ''} />
        {mode === 'signup' && <Field label="Your name" name="full_name" error={e.full_name} required><Input name="full_name" defaultValue={state.values?.full_name} autoComplete="name" /></Field>}
        <Field label="Email" name="email" error={e.email} required><Input name="email" type="email" defaultValue={state.values?.email} autoComplete="email" /></Field>
        <Field label="Password" name="password" error={e.password} required><Input name="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></Field>
        {state.error && <p className="rounded-xl bg-red-50 p-3 text-sm text-danger">{state.error}</p>}
        <SubmitButton pending={mode === 'login' ? 'Signing in…' : 'Creating…'}>{mode === 'login' ? 'Sign in' : 'Create account'}</SubmitButton>
      </form>
      <p className="mt-6 text-center text-sm text-muted">
        {mode === 'login' ? <>New to WedPilot? <Link className="font-semibold text-primary" href="/signup">Create an account</Link></> : <>Already have an account? <Link className="font-semibold text-primary" href="/login">Sign in</Link></>}
      </p>
    </Card>
  );
}
