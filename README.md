# LendLoop

Borrow what you need. Lend what you don't.

A neighborhood tool-lending board. Neighbors list tools, request a date range, approve or decline, and mark loans returned. Convex owns the rules. n8n owns delivery: a signed webhook for request notices, and a daily job that fetches overdue loans, sends a reminder, and writes the result back.

This is a fictional product. I built it as the Fluence take-home. Nothing here is deployed.

## Architecture

```text
Browser
  └─ Next.js App Router (Clerk session when configured)
       └─ Convex queries / mutations
            ├─ users, tools, loans
            └─ outbox ──HMAC POST──► n8n request workflow
                                      (mock notify, fields only)

n8n daily schedule
  └─ GET /overdue-loans  (Bearer)
       └─ mock reminder
            └─ HMAC POST /reminders  (idempotent write-back)
```

Convex is the source of truth. n8n never reads the database and never decides whether a request is allowed. It receives the smallest payload that can notify one person, and it writes back only a reminder receipt.

If Clerk or Convex env vars are missing, the UI boots in a local preview with the same seed neighborhood and the same authorization functions. That path is for walking the screens. It is not a substitute for a Convex deployment.

## Stack

- Next.js App Router, TypeScript, Tailwind, shadcn/ui
- Clerk
- Convex
- n8n, self-hosted with Docker
- Vitest for authorization and HMAC tests

## Pages and roles

**Public (`/`).** Board name, tagline, a read-only list of tools that are free today (name and category only), and a sign-in button.

**Signed in.** Browse with availability and category filter, list/edit/delete your own tools, request a date range, approve or decline incoming requests, mark returned, withdraw your own open request. Views: My listings, My requests, Incoming.

**Member.** Create, edit and delete only your own listings. Act only on requests for your tools or requests you made.

**Admin.** Remove any listing, view every loan, mark a neighbor as Trusted Lender. Admin is assigned from `ADMIN_EMAILS` / `ADMIN_CLERK_USER_IDS` when a profile is ensured. In the local preview, Sam is the admin.

Automation activity is shown on each loan when a notice or reminder has been recorded, e.g. "Overdue reminder sent yesterday".

## Local setup

### Preview without cloud accounts

```bash
npm install
npm run dev
```

Open http://127.0.0.1:43127. Sign in as Maya, Jordan, Priya or Sam. This uses in-memory seed data and does not call Clerk or Convex.

### Full stack

1. Create a Clerk application. Activate the Convex integration and copy the Frontend API URL.
2. Create a Convex project (`npx convex dev`) and set:

   ```bash
   npx convex env set CLERK_JWT_ISSUER_DOMAIN https://your-app.clerk.accounts.dev
   npx convex env set LENDLOOP_SHARED_SECRET "$(openssl rand -hex 32)"
   npx convex env set N8N_WEBHOOK_URL http://localhost:5678/webhook/lendloop-request
   npx convex env set ADMIN_EMAILS you@example.com
   ```

3. Copy `.env.example` to `.env.local` and fill `NEXT_PUBLIC_CONVEX_URL`, the Clerk keys, and the same `LENDLOOP_SHARED_SECRET`.
4. In Clerk, add a JWT template named `convex` if the integration did not already create one.
5. Seed the board once the backend is running:

   ```bash
   npx convex run seed:run
   ```

6. Start n8n (see below), import the workflow JSON, set the error workflow, then turn the two main workflows on.

Run Next and Convex together:

```bash
npx convex dev
npm run dev
```

## n8n

```bash
cp n8n/.env.example .env   # or export the two variables in your shell
docker compose up -d
```

n8n listens on http://localhost:5678. Create the local owner account on first launch.

Import, in this order:

1. `n8n/workflows/error-handler.json`
2. `n8n/workflows/request-notifications.json`
3. `n8n/workflows/overdue-reminders.json`

On the two product workflows, set **Error Workflow** to `LendLoop Error Handler` if the import did not keep the id. The JSON contains no credentials.

The request webhook path is `lendloop-request`. After activate, the URL is `http://localhost:5678/webhook/lendloop-request` (or `/webhook-test/...` while you are still in the editor). Put that URL in Convex as `N8N_WEBHOOK_URL`.

The daily workflow calls `GET $LENDLOOP_CONVEX_SITE_URL/overdue-loans` and `POST .../reminders`. The Convex site URL looks like `https://<deployment>.convex.site`.

HTTP nodes retry three times. Failed runs go to the error workflow, which logs workflow name, execution id and error message — not the payload.

## Environment variables

| Name | Where | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_CONVEX_URL` | Next.js | Convex client |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Next.js | Clerk |
| `CLERK_SECRET_KEY` | Next.js | Clerk |
| `CLERK_JWT_ISSUER_DOMAIN` | Convex | Clerk Frontend API URL |
| `LENDLOOP_SHARED_SECRET` | Next.js, Convex, n8n | HMAC and Bearer |
| `N8N_WEBHOOK_URL` | Convex | Request notices |
| `LENDLOOP_CONVEX_SITE_URL` | n8n | Overdue fetch and write-back |
| `ADMIN_EMAILS` / `ADMIN_CLERK_USER_IDS` | Convex | First-class admin grant |
| `NEXT_PUBLIC_DEMO_MODE` | Next.js | Force the local preview |

Examples live in `.env.example`, `convex/.env.example` and `n8n/.env.example`. None of them contain real secrets.

## Scripts

```bash
npm run dev        # Next on 43127
npm run build
npm run lint
npm run typecheck
npm test
```

## Security and data-minimization decisions

**Least privilege in public lists.** `tools.listPublic` returns `{ name, category }` for tools that are listed and not on loan today. No owner id, no first name, no contact fields.

**No owner details leaked from the board.** Authenticated browse shows a first name and a Trusted Lender flag because that is what a neighbor actually needs. Email and Clerk ids stay in the `users` table and never leave Convex queries. Webhook payloads do not include names or emails — only tool name, status, dates, loan id and recipient role.

**Authorization is in Convex, not the UI.** Every mutation calls `convex/lib/policy.ts`. The Next.js pages hide buttons; they are not the control. The local preview engine uses the same policy functions, and the tests hit those functions directly.

**Input validation.** Names, descriptions, categories, conditions and ISO dates are checked in Convex before write. Date ranges that overlap an approved loan are rejected.

**Webhook authentication, both directions.** Convex signs `timestamp + "." + rawBody` with HMAC-SHA256 and sends `x-lendloop-timestamp` / `x-lendloop-signature`. n8n verifies the window (five minutes) with a constant-time compare. n8n calls Convex HTTP routes with `Authorization: Bearer` and, for write-backs, the same HMAC. Secrets live in environment variables and n8n env, never in repo JSON.

**Idempotency.** Reminder write-backs key on `loanId:YYYY-MM-DD`. A unique lookup on `automationEvents.dedupeKey` returns `{ duplicate: true }` instead of inserting again. Request notices use an outbox row plus an event id. Retries from n8n or from Convex's scheduler do not create a second reminder for the same day.

**Retries and failures.** The Convex deliver action retries with backoff (five attempts) and records `skipped` when n8n is not configured, `failed` when it is and still cannot deliver. n8n HTTP and Code nodes retry three times. The error workflow makes a failed run visible. Nothing in that log is a person's name or email.

**Logging.** Application logs and n8n `console.log` lines use tool name, loan id, status and role. I did not add request-body dumps.

## What I would change to run this in production

- Put n8n behind TLS, with basic auth or SSO on the editor, and a dedicated webhook credential store rather than raw env in HTTP nodes.
- Replace the mock `console.log` notices with email through a provider, still using only the minimized payload plus a contact lookup that n8n keeps privately.
- Move admin grants off a comma-separated env var and onto an audited Convex mutation with a second factor.
- Add rate limits on listing create and on the public HTTP routes.
- Run Convex in prod with a separate Clerk instance, and stop shipping the in-memory preview path in that build.
- Add Datadog/Sentry on the Next.js app and treat the n8n error workflow as the automation pager, not stdout.
- Soft-deleted listings should age out, and overdue reminders should stop after a cap so a forgotten loan does not email forever.

## Tests

Authorization, date overlap, HMAC verification and the demo engine's use of the same policy module:

```bash
npm test
```
