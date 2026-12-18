# WedPilot

Wedding planner management software for planning companies: weddings, tasks, events, run sheets, vendors, budgets, guests, documents and a client portal, from the first client meeting to the last vendor payment.

This repository holds two things:

| Folder | What it is |
| --- | --- |
| `src/`, `supabase/` | The multi-tenant SaaS build: Next.js (App Router, TypeScript, Tailwind) on Supabase (Postgres, Auth, Storage, Realtime). Built in phases; see the roadmap below. |
| `hosted-app/` | The complete working app hosted on claude.ai, a plain HTML/JS single-page app on the platform's shared database. It already has every module and is the functional reference for later phases. |

## Deploy

Step-by-step guide for Hostinger: [docs/DEPLOY-HOSTINGER.md](docs/DEPLOY-HOSTINGER.md).

## Quick start (local development)

1. Create a Supabase project (or run `supabase start` locally).
2. Apply the schema and built-in templates:
   ```bash
   supabase db push              # applies supabase/migrations
   psql "$DATABASE_URL" -f supabase/seed.sql
   ```
   Or paste both files into the Supabase SQL editor, migration first.
3. Copy `.env.example` to `.env.local` and fill in the project URL and anon key.
4. Install and run:
   ```bash
   npm install
   npm run dev
   ```
5. Sign up, create your organization, then create a wedding and pick the “Complete wedding checklist” template.

For reminders, schedule `GET /api/cron/reminders` daily with `Authorization: Bearer $CRON_SECRET` (it needs `SUPABASE_SERVICE_ROLE_KEY`).

## Architecture

**Tenancy.** Every business row carries `organization_id`. Row Level Security is on for every table, so one company can never read another's data, even with a crafted query.

**Roles** (`organization_members.role`) are enforced in the database through `security definer` helper functions used by the policies:

| Role | Weddings visible | Finance (bookings, budgets, expenses, payments) | Vendors | Team & settings |
| --- | --- | --- | --- | --- |
| Super Admin, Business Admin | All | Yes | Manage | Yes |
| Wedding Planner | All | Yes | Manage | No |
| Project Manager | Assigned | Yes | Manage | No |
| Event Coordinator, Team Member | Assigned | No | Read | No |
| Client, Vendor | Assigned, client view only | No | No | No |

Clients only ever see events, the run sheet, tasks marked `client_visible`, non-internal notes, shared documents and approval requests. They answer approvals through `respond_to_approval()`, the only write they can make.

**Audit log.** A trigger writes every insert, update and delete on business tables to `activity_logs` with the changed fields. There are no client-side write policies on that table.

**Automation in the database.**
- Completing a task stamps `completed_at`, and creates the next occurrence if the task repeats.
- Assigning a task notifies the assignee.
- `apply_template()` copies a checklist template into a wedding, with due dates offset from the wedding date.
- `generate_reminders()` creates due, overdue and payment reminders, using each organization's reminder days (7, 3 and 1 by default) plus per-task custom reminder dates.

**Files** live in the private `wedding-files` bucket under `<organization_id>/<wedding_id>/…`. Storage policies reuse the same wedding access check.

**Notifications.** In-app notifications are rows in `notifications`, which the app receives in real time. Email and WhatsApp go through provider adapters in `src/lib/notifications`, which use each provider's official API. They are kept separate from the in-app logic.

**Subscriptions.** The plans are Free, Starter, Professional and Business (`src/lib/billing/plans.ts`). The table `subscriptions` holds a `provider` field, so a payment gateway can be plugged in later. Plan limits are checked when a wedding is created.

**Validation.** All writes go through server actions with zod schemas (`src/lib/validation.ts`). The database also enforces checks, for example that the end date is not before the wedding date and that an advance is not more than the booking amount.

## Database tables

organizations, profiles, organization_members, subscriptions, weddings, wedding_members, events, tasks, task_assignees, subtasks, task_comments, task_attachments, checklist_templates, checklist_template_tasks, vendors, vendor_bookings, budgets, expenses, payments, guest_groups, guests, rsvps, timeline_items, documents, notes, client_approvals, notifications, activity_logs.

## Roadmap

| Phase | Scope | Status |
| --- | --- | --- |
| 1 | Auth, organization setup, dashboard, wedding projects (create, edit, delete, workspace) | Done in this branch |
| 2 | Task management (list, kanban, calendar, timeline, subtasks, comments, attachments, bulk edit), checklist templates (custom editing), events & functions | Schema done; task list, filters, status changes and template loading done; remaining views next |
| 3 | Run sheet with drag and drop and PDF export, vendors and bookings, budget and expenses, payments | Schema done |
| 4 | Guests with Excel/CSV import and export, team management, documents, notes | Schema done |
| 5 | Client portal, notifications centre with email and WhatsApp delivery, reports with PDF/Excel/CSV export, global search, billing | Schema and job done |

The `hosted-app/` folder shows the intended behaviour for every phase.
