'use client';
import { useState, useTransition } from 'react';
import { Button } from './ui';

/** Destructive action behind a confirmation dialog. */
export function ConfirmButton({ action, title, message, label = 'Delete', className }: { action: () => Promise<unknown>; title: string; message: string; label?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <Button type="button" variant="ghost" className={className ?? 'text-danger'} onClick={() => setOpen(true)}>{label}</Button>
      {open && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h2 className="text-lg font-bold">{title}</h2>
            <p className="mt-2 text-muted">{message}</p>
            {error && <p className="mt-2 text-sm text-danger">{error}</p>}
            <div className="mt-6 flex justify-end gap-2">
              <Button type="button" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="button" variant="danger" disabled={pending} onClick={() => start(async () => { try { await action(); setOpen(false); } catch (e) { setError(e instanceof Error ? e.message : 'Failed'); } })}>{pending ? 'Deleting…' : label}</Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
