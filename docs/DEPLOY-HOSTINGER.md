# Deploy WedPilot on Hostinger

WedPilot is a Next.js app with a Supabase database. Hostinger runs the app; Supabase stores the data, logins and files. Plan about 30 minutes.

**Hostinger plan:** any Web or Cloud hosting plan that offers **Node.js web apps** (for example Business or Cloud). A VPS also works (see the end).

---

## Step 1. Create the Supabase database (free)

1. Go to [supabase.com](https://supabase.com), sign up, and click **New project**. Pick a region near your clients (for India: Mumbai). Save the database password somewhere safe.
2. When the project is ready, open **SQL Editor → New query**.
3. Open `supabase/migrations/20261218000000_init.sql` from this repo, copy everything, paste it into the editor and click **Run**. It should say “Success”.
4. Click **New query** again, paste everything from `supabase/seed.sql`, and click **Run**. This adds the ready-made wedding checklists.
5. Go to **Project Settings → API** and copy two values:
   - **Project URL** (looks like `https://abcd1234.supabase.co`)
   - **anon public** key
   Also copy the **service_role** key (keep this one secret; it is only for the reminder job).

## Step 2. Deploy the app on Hostinger

1. Log in to **hPanel → Websites → Add website / Create site → Web App** (Node.js).
2. Choose your domain (or a temporary `hostingersite.com` address to test first).
3. Choose **Import from GitHub**, connect your GitHub account and pick the **`pawarart143/wedpilot`** repository and the **`main`** branch.
4. Build settings:
   | Setting | Value |
   | --- | --- |
   | Framework | **Next.js** |
   | Node version | **20.x** or **22.x** |
   | Package manager | **npm** |
   | Build command | `npm run build` |
   | Output directory | `.next` |
5. **Environment variables** — add these (paste as `KEY=value` lines):
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://abcd1234.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-public-key
   NEXT_PUBLIC_SITE_URL=https://your-domain.com
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
   CRON_SECRET=any-long-random-text
   ```
   Variables starting with `NEXT_PUBLIC_` are built into the app, so if you change them later, click **Redeploy**.
6. Click **Deploy** and wait for the build to finish (a few minutes). Every push to `main` redeploys automatically.

## Step 3. Connect Supabase logins to your domain

In Supabase go to **Authentication → URL Configuration**:
- **Site URL:** `https://your-domain.com`
- **Redirect URLs:** add `https://your-domain.com/auth/callback`

(Optional) **Authentication → Providers → Email**: turn off “Confirm email” if you want new team members to sign in without clicking an email link.

## Step 4. Daily reminders (optional)

In hPanel open **Advanced → Cron Jobs**, choose **Custom**, run once a day (for example 7:00 AM), with this command:

```
curl -s -H "Authorization: Bearer any-long-random-text" https://your-domain.com/api/cron/reminders
```

Use the same text you set as `CRON_SECRET`. This creates due-date, overdue and payment reminders inside the app.

## Step 5. First login

1. Open `https://your-domain.com` → **Create an account**.
2. Enter your company name. You are now the **Super Admin**.
3. Create your first wedding and choose **Complete wedding checklist** to get all 64 tasks with due dates.

---

## Troubleshooting

| Problem | Fix |
| --- | --- |
| Build fails with “Invalid URL” or Supabase errors | Check the two `NEXT_PUBLIC_SUPABASE_…` values, then **Redeploy**. |
| Login works but the page keeps going back to /login | Make sure the Site URL in Supabase matches your domain exactly (with `https://`). |
| “relation … does not exist” | The SQL in Step 1 was not run, or failed part-way. Run the migration again in a fresh project. |
| Confirmation email link opens localhost | Set `NEXT_PUBLIC_SITE_URL` and the Supabase Site URL to your domain. |

## Using a Hostinger VPS instead

```bash
# on the VPS (Ubuntu), as a sudo user
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt install -y nodejs nginx
git clone https://github.com/pawarart143/wedpilot.git && cd wedpilot
cp .env.example .env.local   # fill in the values from Step 1
npm ci && npm run build
sudo npm i -g pm2 && pm2 start npm --name wedpilot -- start && pm2 save && pm2 startup
```
Then point Nginx at `http://127.0.0.1:3000` and add HTTPS with `sudo apt install certbot python3-certbot-nginx && sudo certbot --nginx`.
