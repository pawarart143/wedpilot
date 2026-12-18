import { z } from 'zod';
import { TASK_CATEGORY, TASK_PRIORITY, TASK_STATUS, WEDDING_STATUS, CURRENCIES } from './constants';

const optText = (max = 500) => z.string().trim().max(max).optional().transform((v) => (v ? v : null));
const optDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a valid date').optional().or(z.literal('')).transform((v) => v || null);
const phone = z.string().trim().regex(/^$|^[+\d][\d\s()-]{5,}$/, 'Enter a valid phone number').optional().transform((v) => v || null);
const money = z.coerce.number().min(0, 'Must be 0 or more').default(0);

export const orgSchema = z.object({
  name: z.string().trim().min(2, 'Company name is too short').max(120),
  currency: z.enum(CURRENCIES).default('INR'),
});

export const weddingSchema = z
  .object({
    name: z.string().trim().min(1, 'Project name is required').max(160),
    bride_name: z.string().trim().min(1, 'Bride name is required').max(120),
    groom_name: z.string().trim().min(1, 'Groom name is required').max(120),
    bride_phone: phone,
    groom_phone: phone,
    family_contacts: optText(2000),
    wedding_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Wedding date is required'),
    end_date: optDate,
    venue: optText(200),
    city: optText(120),
    budget: money,
    guest_count: z.coerce.number().int().min(0).optional().or(z.literal('')).transform((v) => (v === '' || v == null ? null : v)),
    theme: optText(120),
    status: z.enum(WEDDING_STATUS).default('planning'),
    special_instructions: optText(4000),
  })
  .refine((v) => !v.end_date || v.end_date >= v.wedding_date, { path: ['end_date'], message: 'End date must be on or after the wedding date' });

export const taskSchema = z
  .object({
    title: z.string().trim().min(1, 'Title is required').max(200),
    description: optText(5000),
    category: z.enum(TASK_CATEGORY).default('other'),
    priority: z.enum(TASK_PRIORITY).default('medium'),
    status: z.enum(TASK_STATUS).default('not_started'),
    start_date: optDate,
    due_date: optDate,
    client_visible: z.coerce.boolean().default(false),
  })
  .refine((v) => !v.start_date || !v.due_date || v.due_date >= v.start_date, { path: ['due_date'], message: 'Due date cannot be before the start date' });

export type FieldErrors = Record<string, string>;
export type ActionState = { ok?: boolean; error?: string; fieldErrors?: FieldErrors; values?: Record<string, string> };

export function formToObject(fd: FormData) {
  const o: Record<string, string> = {};
  fd.forEach((v, k) => { if (typeof v === 'string') o[k] = v; });
  return o;
}
export function zodErrors(e: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const i of e.issues) out[String(i.path[0] ?? '_')] ??= i.message;
  return out;
}
