# ⏰ Telegram Reminders

A personal, single-user reminder app. You schedule reminders (in IST) from your phone, and a
cron job sends them to your Telegram at the right minute.

**Stack (all free tier):** Next.js 15 (App Router, TypeScript, Tailwind CSS v4) on Vercel Hobby ·
Neon Postgres + Drizzle ORM (`@neondatabase/serverless` HTTP driver) · Telegram Bot API (plain `fetch`) ·
cron-job.org calling `/api/send-due` every minute.

## Features

- Password login (`APP_PASSWORD`) → httpOnly, HMAC-signed cookie valid for 30 days; middleware guards every page.
- Create / edit / delete reminders: title, date & time (IST), optional notes, repeat none / daily / weekly / monthly,
  and **Send to: Telegram, WhatsApp, or both** (checkboxes; a channel whose env vars aren't set is greyed out).
- Upcoming / Sent / All tabs with status badges (pending / sending / sent / failed).
- "Send test message" button.
- `/api/send-due`: atomic claim (`UPDATE … WHERE id IN (SELECT … FOR UPDATE SKIP LOCKED) RETURNING`), so
  overlapping cron calls never double-send; 3 attempts before `failed`; repeating reminders schedule the next
  occurrence in the same transaction.
- Times stored as UTC `timestamptz`, entered and shown in Asia/Kolkata with `date-fns-tz` (never the server's time zone).
- Delivery behind `sendNotification(reminder, channels)` in `lib/notify.ts`. Each channel is tracked separately:
  if Telegram succeeds and WhatsApp fails, the retry only re-sends to WhatsApp.

### Keeping Neon inside the free plan

Neon's free plan scales compute to zero after 5 idle minutes and includes a limited number of compute hours a
month. A query every minute would keep the database awake 24/7 and use up that allowance in a couple of weeks.
So `/api/send-due` first checks a cached "next due time" (Vercel Data Cache, `lib/next-due.ts`). The cache is
refreshed whenever you add, edit or delete a reminder, after each send, and once an hour as a safety net. Most cron
calls answer `{"checked":0,…,"nextDueAt":"…"}` **without touching the database**, and Neon only wakes up when a
reminder is actually due. Add `&force=1` to the URL to bypass the cache.

> If you edit rows directly in the database (Neon console, Drizzle Studio), the app can take up to an hour to
> notice a new earlier reminder. Call `/api/send-due?key=…&force=1` once to pick it up immediately.

## Project structure

```
.
├── app/
│   ├── actions.ts                 # Server Actions: create/update/delete reminder, send test message (zod-validated)
│   ├── api/
│   │   ├── send-due/route.ts      # Cron endpoint (CRON_SECRET protected)
│   │   └── telegram/chat-id/route.ts  # Helper: lists chat ids from getUpdates (login required)
│   ├── globals.css
│   ├── icon.svg
│   ├── layout.tsx
│   ├── login/
│   │   ├── actions.ts             # login / logout
│   │   ├── login-form.tsx
│   │   └── page.tsx
│   ├── new/page.tsx               # New reminder
│   ├── not-found.tsx
│   ├── page.tsx                   # Reminder list with tabs
│   ├── templates/                 # WhatsApp templates page + actions
│   └── reminders/[id]/edit/page.tsx
├── components/                    # Form, buttons, badge, shared Tailwind classes
├── drizzle/                       # Generated SQL migrations
├── lib/
│   ├── auth.ts                    # Signed session cookie (Web Crypto, works in middleware)
│   ├── db/index.ts                # Drizzle + Neon HTTP client
│   ├── db/schema.ts               # `reminders` table
│   ├── env.ts
│   ├── next-due.ts                # Cached next-due time (keeps Neon asleep)
│   ├── notify.ts                  # sendNotification() interface
│   ├── reminders.ts               # Claim / send / retry / repeat logic
│   ├── session.ts                 # requireAuth() for server actions
│   ├── telegram.ts                # Telegram Bot API via fetch
│   ├── whatsapp.ts                # WhatsApp Cloud API (template message) via fetch
│   ├── channel-options.ts         # Which channels are configured, for the form
│   ├── time.ts                    # IST ⇄ UTC helpers, next occurrence
│   └── validation.ts              # zod schemas
├── scripts/
│   ├── get-chat-id.mjs            # npm run chat-id
│   └── migrate.mjs                # npm run db:migrate
├── middleware.ts                  # Redirects to /login without a valid cookie
├── drizzle.config.ts
├── .env.example
└── package.json
```

## Setup

You need Node.js 20.6 or newer (22 recommended).

```bash
npm install
cp .env.example .env.local
```

Generate the two secrets with `openssl rand -hex 32` (run it twice) and put them in `CRON_SECRET` and
`SESSION_SECRET`. Choose an `APP_PASSWORD`.

### 1. Create a Telegram bot

1. In Telegram, open **@BotFather** and send `/newbot`.
2. Pick a display name and a username ending in `bot`.
3. BotFather replies with a token like `123456789:AAH…`. Put it in `TELEGRAM_BOT_TOKEN`.

### 2. Get your chat id

1. Open your new bot in Telegram (BotFather sends a `t.me/...` link) and press **Start** (sends `/start`).
2. Run:
   ```bash
   npm run chat-id
   ```
   It prints something like `private  yourname  TELEGRAM_CHAT_ID=123456789`. Copy the number into
   `TELEGRAM_CHAT_ID`.
3. Once deployed, you can also log in and open `https://<your-app>.vercel.app/api/telegram/chat-id`.

If it says there are no messages, send `/start` again and re-run it (updates are kept for 24 hours).

### 3. Create a Neon database

1. Sign up at [neon.com](https://neon.com) and create a project (pick the **AWS Asia Pacific (Singapore)** region,
   the closest to India, and to Vercel's `sin1` region).
2. On the project dashboard, click **Connect**, copy the connection string
   (`postgresql://…neon.tech/neondb?sslmode=require`) and put it in `DATABASE_URL`.

### 4. Run migrations

```bash
npm run db:migrate
```

This creates the `reminders` table from `drizzle/0000_init.sql`. If you change `lib/db/schema.ts` later, run
`npm run db:generate` to create a new migration and then `npm run db:migrate` again.

### 5. Deploy to Vercel

1. Push this folder to a GitHub repository (`.env.local` is git-ignored).
2. On [vercel.com](https://vercel.com) → **Add New → Project** → import the repository. The framework is detected
   as Next.js; keep the defaults.
3. Before deploying, open **Environment Variables** and add all six variables from `.env.example` with your values.
4. Click **Deploy**. Open the URL, log in with `APP_PASSWORD`, and tap **Send test message**.
5. Optional: in **Settings → Functions**, set the region to **Singapore (sin1)** so the app sits next to the database.

### 6. Create the cron job on cron-job.org

1. Sign up at [cron-job.org](https://cron-job.org) → **Create cronjob**.
2. **URL:** `https://<your-app>.vercel.app/api/send-due?key=<CRON_SECRET>`
3. **Execution schedule:** Every 1 minute.
4. Request method GET (the default). Optionally, under **Advanced**, remove `?key=…` from the URL and add the
   header `Authorization: Bearer <CRON_SECRET>` instead, so the secret is not in the URL.
5. Turn on failure notifications so cron-job.org emails you if the endpoint starts failing.
6. Save, then use **Test run**. The response should be JSON like `{"checked":0,"sent":0,"failed":0,"nextDueAt":null}`.

### 7. Test locally

```bash
npm run dev
```

1. Open <http://localhost:3000>, log in, and tap **Send test message**.
2. Create a reminder one or two minutes from now.
3. When it is due, trigger the sender yourself (there is no cron locally):
   ```bash
   curl "http://localhost:3000/api/send-due?key=$CRON_SECRET"
   # or
   curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/send-due
   ```
   Expect `{"checked":1,"sent":1,"failed":0}` and a Telegram message. Add `&force=1` to skip the cache check.

## How sending works

1. cron-job.org calls `GET /api/send-due` every minute; the secret is checked in constant time (401 otherwise).
2. If the cached next-due time is in the future, it returns immediately.
3. Otherwise one statement claims up to 25 due rows: `pending` with `remind_at <= now()`, plus rows stuck in
   `sending` for over 5 minutes (a crashed run), flipping them to `sending`. `FOR UPDATE SKIP LOCKED` makes
   overlapping runs skip each other's rows.
4. Each claimed reminder goes through `sendNotification()` for the channels it hasn't reached yet:
   - **Success:** `status = 'sent'`, `sent_at = now()`. For daily/weekly/monthly, the next occurrence is
     inserted as a new `pending` row in the same transaction. It is calculated on the IST calendar, and if the
     app was down for a while, missed occurrences are skipped rather than sent in a burst.
   - **Failure (any channel):** channels that did succeed are saved in `delivered_channels`, `attempt_count + 1` and `last_error` are saved, and it goes back to `pending` to retry next
     minute; after 3 attempts it becomes `failed`. Failed reminders can be rescheduled from the list.
5. The response is `{ checked, sent, failed }`.

Monthly reminders on the 29th to 31st move to the last day of shorter months (for example 31 Jan → 28 Feb), and
continue from that day afterwards.

## WhatsApp setup (optional)

Reminders can also go to your WhatsApp number through Meta's WhatsApp Cloud API. Messages the app starts must use an
approved **utility template**, and Meta charges a small per-message fee for those
([pricing](https://developers.facebook.com/docs/whatsapp/pricing)).

1. **Create a Meta app.** Go to [developers.facebook.com](https://developers.facebook.com) → **My Apps → Create app**,
   choose the WhatsApp use case ("Connect with customers through WhatsApp"), and create or pick a business portfolio.
2. **Get the sender number.** In the app, open **WhatsApp → API Setup**. Meta gives you a free test phone number.
   Copy its **Phone number ID** into `WHATSAPP_PHONE_NUMBER_ID`. Under **To**, add your own WhatsApp number and verify
   it with the code Meta sends (the test number can message up to 5 verified numbers, enough for personal use).
   Put your number, digits only with country code (e.g. `919876543210`), in `WHATSAPP_TO`.
3. **Create the template.** In **WhatsApp Manager → Message templates → Create template**:
   - Category **Utility**, name `reminder_alert`, language **English** (`en`).
   - Body (exactly three variables, in this order; Meta requires enough fixed text around them and the body
     can't start or end with a variable):
     ```
     Hello! This is your scheduled reminder from Reminder App.

     Reminder: {{1}}
     Scheduled time: {{2}}
     Notes: {{3}}

     You are receiving this because you set this reminder yourself.
     ```
   - Sample values: `Pay the water bill`, `25 Dec 2026, 10:00 AM`, `Consumer no. 12345`.
   - Submit and wait for approval (usually minutes). If you use a different name or language, set
     `WHATSAPP_TEMPLATE_NAME` / `WHATSAPP_TEMPLATE_LANG`. Reminders without notes send `-` as the third value.
4. **Create a permanent token.** The token on the API Setup page expires after 24 hours. Instead, go to
   **Meta Business settings → Users → System users → Add** (role Admin), then **Assign assets**: your app (full control)
   and your WhatsApp account (full control). Click **Generate token**, pick the app, set expiry to **Never**, and tick
   `whatsapp_business_messaging` and `whatsapp_business_management`. Put it in `WHATSAPP_TOKEN`.
5. **Add templates in the app.** Open **Templates** (top of the reminder list). The migration already adds Meta's
   sample `hello_world` (`en_US`, no variables) and `reminder_alert` (`en`, title / date & time / notes). To use
   another approved template, add it with the same name and language as in WhatsApp Manager, and map each `{{n}}`
   to the reminder's title, date & time or notes. **Send test** on each template checks it end to end. When you
   tick WhatsApp on a reminder, pick which template it uses.
6. Add the variables to `.env.local` and to Vercel (then **Redeploy**). Open the app: the **WhatsApp** checkbox is now
   enabled, and **Send test message** sends to every configured channel.

Run `npm run db:migrate` after updating; it adds the `channels`/`delivered_channels` columns (existing reminders
default to Telegram) and the `whatsapp_templates` table.

## Adding another channel

`lib/notify.ts` is the only place that knows about delivery. Add the channel name to `CHANNEL_OPTIONS` in
`lib/db/schema.ts` (and the check constraint), add a `Notifier` for it in `notifiers`, then run `npm run db:generate`
and `npm run db:migrate`. The form, list and sender pick it up automatically.

## Security notes

- Every page and API route except `/login` and `/api/send-due` requires the login cookie; server actions check it
  again.
- The cookie is httpOnly, `SameSite=Lax`, `Secure` in production, and signed with HMAC-SHA256 using `SESSION_SECRET`.
  Changing `SESSION_SECRET` logs out every device.
- Wrong passwords are slowed down by ~0.7 s. Use a long `APP_PASSWORD`, since there is no account lockout.
