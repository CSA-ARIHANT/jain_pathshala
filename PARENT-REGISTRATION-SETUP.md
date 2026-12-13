# Jain Pathshala – Parent Registration & Approval Add-on

This package adds a public parent admission form and a restricted Admin/Teacher review queue.

## What it does

1. Parents open `parent-registration.html` and submit a child's details.
2. Submissions are stored in the new `parent_registration_requests` table with `status='pending'`.
3. Admins/Teachers open `parent-approvals.html`, authenticate with their existing 4-digit PIN, and review pending applications.
4. Approval inserts the student into the existing `students` table using the same field names used by the current application, then marks the request approved in one database transaction.
5. Rejected requests remain outside the active student table.

## Existing data and policies

- No existing table is altered by the migration.
- No existing RLS policy is dropped or modified.
- The new request table has RLS enabled and deliberately has no public/anon policies.
- The Edge Function uses a server-side Supabase service-role secret. Never put that secret in `config.js`, HTML, GitHub, or any browser code.
- The existing public `config.js` publishable key remains as-is.

## Deployment – required before the link works

The ZIP is a source package; the new Supabase backend must be deployed once.

### 1. Back up first

Export/backup the Supabase database and keep a copy of the current GitHub repository before deployment.

### 2. Create the new request table and approval RPC

In Supabase Dashboard → SQL Editor, run the complete file:

`supabase/parent-registration.sql`

This is an additive migration. It creates only `parent_registration_requests` and the `approve_parent_registration` function.

### 3. Deploy the Edge Function

Install Supabase CLI and authenticate, then from the project folder:

```bash
supabase login
supabase link --project-ref rddnneoeanzbcjyekxli
supabase secrets set SUPABASE_URL="https://rddnneoeanzbcjyekxli.supabase.co" SUPABASE_SERVICE_ROLE_KEY="<YOUR_SERVICE_ROLE_SECRET>"
supabase functions deploy parent-registration
```

Use the **service_role secret** from Supabase Dashboard → Project Settings → API. Do not share it or commit it to GitHub. The function config sets `verify_jwt = false` because public parent submissions do not have a Supabase Auth session; the function itself verifies Admin/Teacher PINs for every queue/read/approval action.

### 4. Publish the website

Upload the contents of `jain_pathshala-main` to the existing GitHub repository, preserving the current `config.js` values. The new pages will be:

- Parent form: `https://csa-arihant.github.io/jain_pathshala/parent-registration.html`
- Admin/Teacher review: `https://csa-arihant.github.io/jain_pathshala/parent-approvals.html`

The landing page also gets a “नए विद्यार्थी का प्रवेश आवेदन” link, and Admin/Teacher navigation gets “प्रवेश आवेदन”.

### 5. Test before sharing widely

- Submit one test application from a parent phone.
- Confirm it appears as Pending in the review page.
- Confirm the request is NOT present in `students` before approval.
- Approve using an Admin PIN; verify exactly one student is created with the expected details.
- Repeat with a Teacher PIN.
- Reject a separate test application; verify no student is created.
- Try an incorrect PIN and verify that queue access and approval are denied.
- Confirm anonymous REST requests cannot SELECT or UPDATE `parent_registration_requests`.

## Important limitations / production hardening

- The current app uses a legacy PIN-based login model. This add-on verifies those existing PINs on the server for admission review, but it does not migrate the whole application to Supabase Auth.
- The existing teacher PINs and Admin PIN are stored in the current database as the existing application expects. Consider migrating all staff/admin authentication to Supabase Auth with hashed credentials in a separate security project.
- Add Cloudflare Turnstile or equivalent CAPTCHA and edge-function rate limiting before advertising the public form broadly.
- Parent contact details and child information are personal data. Share the form only with intended families and restrict access to the Supabase project.
- This environment cannot deploy to your Supabase project or GitHub account. The backend deployment steps above are required; the URLs will return an error until those steps are completed.


## Login IP protection
Run the updated `supabase/parent-registration.sql` migration in Supabase SQL Editor (it adds `login_ip_guard` and its service-role-only RPC). Redeploy the `parent-registration` Edge Function. The login screen will then enforce a 10-minute IP block after 5 failed PIN attempts, followed by a 24-hour block after 10 further failures from the same IP. A successful login resets that IP counter.
