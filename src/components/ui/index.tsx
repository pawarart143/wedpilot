import { cn } from '@/lib/utils';
import { label } from '@/lib/constants';

export function Card({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-2xl border border-line bg-white p-5 shadow-sm', className)} {...p} />;
}

const variants = {
  primary: 'bg-primary text-white border-primary hover:bg-primary-dark',
  secondary: 'bg-white text-ink border-line hover:border-ink/30',
  danger: 'bg-danger text-white border-danger hover:opacity-90',
  ghost: 'bg-transparent border-transparent hover:bg-black/5',
};
export function Button({ variant = 'secondary', className, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof variants }) {
  return <button className={cn('inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold transition disabled:opacity-50', variants[variant], className)} {...p} />;
}
export function buttonClass(variant: keyof typeof variants = 'secondary', className?: string) {
  return cn('inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold transition', variants[variant], className);
}

const control = 'w-full min-h-11 rounded-xl border border-line bg-white px-3 text-base outline-none focus:border-primary focus:ring-4 focus:ring-primary-soft';
export function Field({ label: l, name, error, required, className, children }: { label: string; name: string; error?: string; required?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <label htmlFor={name} className={cn('flex flex-col gap-1.5 text-sm font-semibold text-muted', className)}>
      <span>{l}{required && <span className="text-danger"> *</span>}</span>
      {children}
      {error && <span className="text-xs text-danger">{error}</span>}
    </label>
  );
}
export function Input(p: React.InputHTMLAttributes<HTMLInputElement>) { return <input id={p.name} {...p} className={cn(control, p.className)} />; }
export function Textarea(p: React.TextareaHTMLAttributes<HTMLTextAreaElement>) { return <textarea id={p.name} {...p} className={cn(control, 'min-h-24 py-2', p.className)} />; }
export function Select({ options, ...p }: React.SelectHTMLAttributes<HTMLSelectElement> & { options: readonly string[] | { value: string; label: string }[] }) {
  return (
    <select id={p.name} {...p} className={cn(control, p.className)}>
      {options.map((o) => (typeof o === 'string' ? <option key={o} value={o}>{label(o)}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}
    </select>
  );
}

const tones: Record<string, string> = {
  completed: 'bg-green-50 text-success', confirmed: 'bg-green-50 text-success',
  in_progress: 'bg-blue-50 text-blue-600', planning: 'bg-blue-50 text-blue-600',
  pending_approval: 'bg-amber-50 text-amber-700', on_hold: 'bg-amber-50 text-amber-700', inquiry: 'bg-amber-50 text-amber-700',
  cancelled: 'bg-red-50 text-danger', urgent: 'bg-red-50 text-danger', overdue: 'bg-red-50 text-danger',
  high: 'bg-primary-soft text-primary-dark',
};
export function Badge({ value, children }: { value: string; children?: React.ReactNode }) {
  return <span className={cn('inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold', tones[value] ?? 'bg-black/5 text-muted')}>{children ?? label(value)}</span>;
}

export function Progress({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-black/5"><div className={cn('h-full rounded-full', value >= 100 ? 'bg-success' : 'bg-primary')} style={{ width: `${Math.min(100, value)}%` }} /></div>
      <b className="w-9 text-right text-xs">{value}%</b>
    </div>
  );
}

export function Empty({ title, text, children }: { title: string; text?: string; children?: React.ReactNode }) {
  return <div className="py-10 text-center text-muted"><h3 className="mb-1 font-bold text-ink">{title}</h3>{text && <p>{text}</p>}{children && <div className="mt-4">{children}</div>}</div>;
}
