# PakLink

User-facing brand is **PakLink** (renamed from ParkLink); folder names, code identifiers and the database keep the original `parklink` naming.

| App | Folder | URL |
| --- | --- | --- |
| Backend API (Express + Prisma) | `be/` | http://localhost:3000 |
| Web app (Next.js, Turbopack) | `parklink-web/` | http://localhost:3001 |
| Admin panel (Next.js) | `parklink-admin/` | http://localhost:3002 |
| PostgreSQL / Redis (Docker) | `docker-compose.yml` | ports from `be/.env` |

## Prerequisites

Node 22+, Docker Desktop running, and `be/.env` filled in. Required beyond the usual `DATABASE_URL` / `REDIS_URL`:

| Variable | Purpose |
| --- | --- |
| `JWT_ACCESS_SECRET` | Signs login tokens; at least 32 characters. Changing it logs everyone out. |
| `WEB_APP_URL` | Public base URL of the web app (`http://localhost:3001` locally). Used for links in SMS and Stripe redirects. |
| `FRONT_END_URL` | Comma-separated origins allowed by CORS (web app and admin panel). |

Optional: `SMS_DRIVER=console` logs OTPs instead of sending real SMS while developing; `STRIPE_WEBHOOK_SECRET` enables the Stripe webhook (see below).

## Payments

All prices are in Pakistani rupees and charged through Stripe in PKR. They live in one place, `be/src/config/pricing.ts`: stickers Rs 500 (Simple), Rs 1,200 (Pro), Rs 2,500 (Premium), and the Family pack of 4 Pro stickers for Rs 4,000; events cost Rs 500 + Rs 50 per hour + Rs 5 per vehicle of capacity. The public pricing page shows the sticker prices too, so keep the two in step.

Card payments are confirmed two ways, and both verify the payment with Stripe before anything is marked paid:

1. When the payer returns from Stripe, the web app asks the backend to confirm (works locally with no extra setup).
2. Stripe calls `POST /api/webhooks/stripe`, which also covers payers who close the tab after paying. To use it locally, install the [Stripe CLI](https://docs.stripe.com/stripe-cli) and run `stripe listen --forward-to localhost:3000/api/webhooks/stripe`, then put the `whsec_...` it prints into `STRIPE_WEBHOOK_SECRET` in `be/.env`. In production, add the endpoint in the Stripe dashboard for `checkout.session.completed`, `checkout.session.async_payment_succeeded` and `payment_intent.succeeded`.

Cash-on-delivery sticker orders have their stickers issued with the order, so every order (card or cash) can be printed and dispatched; the customer cannot see or use the stickers until the order is paid. Platform staff confirm the cash in the admin panel (Sticker Orders → Confirm cash) once it is collected, normally at the door.

Events go live automatically: a paid or approved event becomes `ACTIVE` at its start time and `ENDED` at its end time.

## Stickers: design, printing and tracking

1. At checkout the customer picks a sticker design (Classic, PakLink Teal, Midnight). Customers never print stickers themselves.
2. Admin panel → Sticker Orders lists every order that can be printed (tabs: To print, To dispatch, On the way, Cash to collect, Delivered). The printer icon opens a print sheet: a packing slip (customer, phone, delivery address, items, payment) followed by the cut-out stickers in the chosen design, three per row on A4. Each QR carries `WEB_APP_URL` + `/scan/<code>`, so **`WEB_APP_URL` must be the public address of the web app in production**; a code printed with a localhost address cannot be used by anyone else.
3. On the print page: **Mark as printed**, then **Dispatch** (courier and tracking number; the customer is texted them) and **Mark delivered**. The customer follows the steps on My orders.

Existing databases need `npx prisma db push` once (new nullable order columns, `Sticker.orderId` and the session grace columns); stickers issued before this change are not linked to an order and cannot be printed from it.

## Scanning on a phone

The live camera needs a secure connection (https, or `localhost`); opening the site over `http://192.168.x.x` on a phone blocks it. The scan screen then offers "Take a photo of the QR instead", which uses the phone's own camera and works everywhere. To test the live camera on a phone before deploying, use an https tunnel (for example Cloudflare Tunnel or ngrok).

## Sessions and incoming calls

A signed-in device stays signed in for 30 days of use: the access token (15 minutes) is renewed from the refresh cookie when the app returns to the foreground, a replaced refresh token still works for two minutes so tabs and retries cannot sign each other out, and only a refusal from the server (not a dropped connection) ends a session. Up to five devices can be signed in at once; a sixth sign-in signs out the device that has been idle longest.

**Web app and API on different domains** (e.g. Vercel + Render): the refresh cookie must reach the API cross-site, so in production it is sent as `SameSite=None; Secure; Partitioned` (`be/src/modules/auth/auth.cookies.ts`; force with `AUTH_COOKIE_CROSS_SITE=true|false`). Without this every session ended when its 15-minute access token expired. The access-token cookie stays `SameSite=Lax` so authenticated routes are not exposed to CSRF. The most robust setup, which also survives Safari's third-party cookie blocking, is to set `NEXT_PUBLIC_API_URL=/api` and `BACKEND_URL=<backend origin>` on the web app (next.config.ts proxies `/api`, making the cookie first-party) plus `NEXT_PUBLIC_SOCKET_URL=<backend origin>`, because WebSockets cannot go through the proxy.

**Passwords** must be 8–72 characters with an uppercase letter, a lowercase letter, a number and a symbol, and not a common password (`be/src/utils/password-policy.ts`, mirrored in `parklink-web/src/lib/password-policy.ts`). This applies to sign-up, password reset and change password; existing accounts keep working until they change their password. `QA_SEED_PASSWORD` must meet the same policy or `npm run seed:qa` refuses to run. An incoming call is sent as a high-urgency web push with a 60-second lifetime and shows as a persistent "Answer" notification; the owner must have turned on push notifications on that device, and `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` and `VAPID_SUBJECT` must be set on the backend.

## Run everything

```bash
npm run setup   # first time only: installs all apps + Playwright Chromium
npm run dev     # Docker up -> schema sync -> admin seed -> backend + web + admin
```

`Ctrl+C` stops the apps; the containers keep running. Add `-- --with-ocr` (or use `npm run dev:ocr`) to also build and run the PaddleOCR plate service.

Docker credentials and ports are derived from `DATABASE_URL` / `REDIS_URL` in `be/.env`, so they can never drift from what the backend uses.

| Command | What it does |
| --- | --- |
| `npm run infra:up` | Start Postgres + Redis and sync the schema |
| `npm run infra:down` | Stop the containers (data kept) |
| `npm run infra:reset` | Remove the containers **and their data** |

## End-to-end tests

```bash
npm run test:e2e           # api + web + admin (75 tests; the 2 OCR tests are skipped)
npm run test:e2e:api       # backend only (fast, no browser)
npm run test:e2e:ocr       # all 77, including OCR (builds a ~2 GB image the first time)
npm run test:e2e:headed    # watch the browser
npm run test:e2e:report    # open the last HTML report
```

Stop `npm run dev` first. The suite starts its own servers and refuses to reuse running ones, because during tests:

- the backend uses a separate `<db>_e2e` database, so your dev data is never touched;
- `SMS_DRIVER=console` is set, so OTPs are logged instead of being sent as real SMS (the tests read them from Redis);
- a throwaway admin with a random password is seeded each run;
- card-payment tests pay with Stripe's test card, and only run when `STRIPE_SECRET_KEY` in `be/.env` is a test key (`sk_test_...`);
- Stripe webhooks are signed with a secret generated for each run, so the real signature check is exercised.

Tests live in `e2e/tests/{api,web,admin}`. Failures keep a trace, screenshot and video under `e2e/test-results/`.

With `SMS_DRIVER=console` the backend also keeps each phone's last few texts in Redis (`sms:console:<phone>`, one hour), which is how tests read links such as the owner's chat link.

## Demo video

```bash
npm run demo:video                                   # writes demo-output/paklink-demo.mp4 and .srt
npm run demo:video -- --voice=ur-PK-UzmaNeural       # another Microsoft neural voice
npm run demo:video -- --voice-engine=windows         # offline Windows voice (Mark) instead
```

Records a narrated, captioned walkthrough of every flow: the three dashboards, sign-up, vehicles, sticker order and admin confirmation, QR scan and anonymous chat, event parking with number-plate recognition at the gate, and the admin overview. Stop `npm run dev` first.

- **Its own world.** Each recording recreates a disposable `<db>_demo` database and fills it with a few weeks of believable Pakistani activity (`be/seed-demo-world.ts`: drivers, cars, rupee orders, events in Lahore, Karachi and Islamabad, support queries), so dashboards look lived-in. Dev and E2E data are never touched, and only `*_demo` databases can be dropped.
- **Voice.** By default the narration uses Microsoft's Pakistani neural voice *Asad* via [edge-tts](https://github.com/rany2/edge-tts), installed the first time into `demo-output/.tts-venv`. This needs internet and sends only the narration text to Microsoft's speech service. `--voice-engine=windows` stays fully offline.
- **Needs** Windows, Python 3 (`py`), ffmpeg on PATH, and Docker for the OCR container (a ~2 GB image, built the first time).

### OCR on real footage

Plate recognition is measured on real traffic video, not only on clean test images:

```bash
npm run ocr:eval -- demo-input/ocr/lahore-traffic.webm        # uses lahore-traffic.labels.json beside it
```

The labels file is written by a person after watching the clip: which plates are visible and when, plus where the footage came from (use openly licensed footage, e.g. CC BY-SA from Wikimedia Commons, or your own recording):

```json
{
  "source": { "title": "Traffic on Mall Road", "author": "…", "license": "CC BY-SA 4.0", "url": "https://commons.wikimedia.org/wiki/File:…" },
  "plates": [{ "plate": "LEA 4729", "from": 2.0, "to": 6.5 }]
}
```

It writes `demo-output/ocr-eval/<clip>/`: `annotated.webm` (every plate found, boxed and read), `detections.json`, and `report.md` / `report.json` (plates read, letters read, false plates). A plate counts as read only if its number is reported while it is on screen; a wrong reading seen in 2+ sampled frames counts as a false plate. When a clip and its labels are in `demo-input/ocr/`, `npm run demo:video` adds a chapter that plays the annotated clip with that measured score and the footage credit.

The script is in `e2e/demo/`: edit `narration.ts` to change what is said and `walkthrough.demo.ts` to change what is shown.
