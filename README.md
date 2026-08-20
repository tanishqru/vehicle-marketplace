# AutoTrade — Used Vehicle Marketplace

A simulated multi-vendor marketplace for used cars and bikes, built to demonstrate a working
**targeted-advertising pipeline**: when a logged-in buyer opens a vehicle's detail page, the server
decides in real time whether to show a generic financing nudge or a personalized **trade-up offer** —
triggered specifically when that buyer is already paying off an EMI on a different vehicle in the
same category (car/bike). The offer's numbers (trade-in credit, extended tenure, new EMI) are
computed server-side from the buyer's actual purchase record, and every time a buyer clicks
"I'm interested," a lead is written to a log the admin dashboard can see — so the whole
view → targeting decision → offer → lead capture → admin visibility loop is provably real, not just
described.

**Live demo:** https://vehicle-marketplace-ten.vercel.app

## Demo credentials

Every seeded account uses the password `password123`. The live site also shows this list in a
"Show login details" banner at the top of every page.

| Role | Email | Notes |
|---|---|---|
| Admin | `admin@marketplace.demo` | Full admin dashboard |
| Seller | `seller1@marketplace.demo` | City Motors — approved |
| Seller | `seller2@marketplace.demo` | Highway Bikes Co — approved |
| Seller | `seller3@marketplace.demo` | Nair Auto Traders — pending approval (exercises the admin approval queue) |
| Buyer | `demo@marketplace.demo` | Active EMI on a Honda Amaze — open any other car listing to see a live trade-up offer |
| Buyer | `buyer2@marketplace.demo` | Owns a bike outright, no EMI — generic ad path |
| Buyer | `buyer3@marketplace.demo` | No purchases yet — generic ad path |

## Roles

- **Admin** — approves/rejects new seller applications, views all users/listings/transactions, and a
  dedicated log of every trade-up lead the ad engine has generated.
- **Sellers** — apply (held in `pending` until an admin approves), then get full listing CRUD, a
  dealer profile, and a buyer-inquiries inbox.
- **Buyers** — browse/filter listings, message sellers, buy outright or via a simulated EMI plan
  (down payment %, tenure), and see "My Garage" with everything they own and any active EMI status.

## The ad engine

`services/adEngine.js` runs once per vehicle-detail page load:

1. If the viewer isn't a logged-in buyer → generic financing card (teaser EMI + similar listings).
2. If they have no **active EMI** purchase → same generic card.
3. If they do, and it's on a different vehicle in the same category as the one they're viewing →
   a **trade-up offer**: estimated trade-in credit (based on equity paid in + straight-line
   depreciation), extra principal needed, and a recomputed EMI over the remaining tenure + a 6-month
   extension — using the exact same `computeMonthlyEmi()` formula (`services/emiService.js`) used at
   original purchase time.

Clicking "I'm interested" re-fetches and re-recomputes the offer server-side (never trusts numbers
echoed back from the form) before writing an `upgrade_leads` record, visible at `/admin/upgrade-leads`.

## Stack

- **Node.js + Express**, server-rendered with **EJS** — no frontend framework, no build step.
- **Firestore** for persistence (via `firebase-admin`) — chosen over the original local SQLite
  prototype because serverless hosting doesn't guarantee local disk survives a restart or is shared
  across instances. Firestore has no joins, so several fields are deliberately denormalized
  (snapshotted at write time) onto the documents that read them — see the field comments in
  `models/*.js`.
- **Vercel** hosts the Express app as a serverless function (`api/index.js`), with `public/` served
  directly by Vercel's CDN. Firebase Cloud Functions/Hosting were the original plan but require the
  Blaze (pay-as-you-go) billing plan; Firestore itself stays on the free Spark plan regardless of
  where the server runs.
- **bcryptjs** (pure JS, no native build step) for password hashing, **express-session** with a
  hand-rolled Firestore-backed session store.
- The design system (glass panels, dotted-grid background, Bricolage Grotesque type, procedurally
  generated gradient thumbnails instead of real photos) is ported from a separate personal portfolio
  project's "paracord" page — light theme only, no dark mode.

## Local development

Requires Node and the Firebase CLI (bundled as a dev dependency, invoke via `npx firebase`).

```bash
npm install
cp .env.example .env          # fill in SESSION_SECRET; emulator vars are already set for local dev

npm run emulators              # terminal 1 — starts the Firestore emulator
npm run seed                   # terminal 2 — seeds demo data into the emulator
npm run dev                    # starts the app at http://localhost:3000
```

`FIRESTORE_EMULATOR_HOST` in `.env` routes all Firestore calls to the local emulator instead of
production — leave it set for local dev, it's simply absent in the deployed environment.

Useful scripts:

- `npm run seed` — idempotent, skips if data already exists.
- `npm run seed:force` — wipes and reseeds from scratch.

## Deployment

The app deploys to Vercel (`npx vercel deploy --prod`) and reads Firestore credentials from three
production environment variables (`vercel env add ...`):

- `SESSION_SECRET` — random string for signing session cookies.
- `FIREBASE_PROJECT_ID` — the Firestore project ID.
- `FIREBASE_SERVICE_ACCOUNT_BASE64` — a base64-encoded Firebase service account JSON key (Project
  Settings → Service Accounts → Generate new private key), since Vercel isn't a GCP environment with
  implicit credentials.

To reseed production data directly (bypassing the emulator), run `db/seed.js` with those same three
variables set inline and `FIRESTORE_EMULATOR_HOST=""` to override anything in `.env`.

## Known simplifications

This is a portfolio/demo project, not a production system — a few things are deliberately simple:

- No real payment gateway or email verification; purchases/EMI are fully simulated and computed
  server-side.
- No CSRF middleware; all mutating actions are plain `POST` forms.
- Firestore queries use equality filters only, with range filtering/sorting/substring search done in
  Node afterward — appropriate at this app's scale (tens to hundreds of documents per collection),
  not a high-volume production pattern.
- All demo accounts share one password and are listed openly in the UI — intentional for a public
  portfolio demo, not something you'd do for a real product.
