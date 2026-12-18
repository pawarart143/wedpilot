'use client';
import { useFormStatus } from 'react-dom';
import { Button } from './ui';

export function SubmitButton({ children, pending, ...p }: React.ComponentProps<typeof Button> & { pending?: string }) {
  const { pending: busy } = useFormStatus();
  return <Button type="submit" variant="primary" disabled={busy} {...p}>{busy ? pending ?? 'Saving…' : children}</Button>;
}
