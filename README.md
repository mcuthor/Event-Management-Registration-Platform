# EventHub

Event management and registration platform (Addon Shareware assignment).

## Stack
- Next.js 14 (App Router) + TypeScript: UI and API routes in one repo
- PostgreSQL + Prisma: the data is relational (org → events → tickets → registrations)
- Auth: bcrypt password hashes, JWT (jose) in an httpOnly cookie
- Zod: one validation schema used on the server (and for client messages)
- Tailwind CSS, Cloudinary (images)

## Run locally
1. `npm install`
2. Copy `.env.example` to `.env` and fill it in. Generate `AUTH_SECRET` with `openssl rand -base64 48`.
3. `npx prisma db push`
4. `npm run db:seed` (creates a demo org)
5. `npm run dev` → http://localhost:3000

## Test credentials
- Organization: `demo@eventhub.test` / `Demo@12345`

## Assumptions
- One registration per email address per event.
- "Active event" means status PUBLISHED.
- Name and email are always collected on the registration form.

## Status
Event creation and registration are implemented. Organizers can build event-specific registration forms, publish a public event page, and review registration totals on the dashboard.

## Registration email
Email delivery is optional. Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and optionally `EMAIL_FROM` in `.env`. Without `SMTP_HOST`, confirmation details are logged in the server terminal and the confirmation page reports that email could not be sent. Registration is retained if email delivery fails.

## Known gaps
- Public registration has no rate limiting or CAPTCHA yet.
- The public event page currently renders only the About, Venue, and Contact sections. The landing-page builder will add the remaining sections, styling, and reordering.
- Anyone with a registration ID can view its confirmation page.
