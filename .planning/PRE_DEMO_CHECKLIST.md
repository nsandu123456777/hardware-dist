# NSA Demo — Pre-Flight Checklist

Run this 30 minutes before the live demo. Everything is intentionally
verifiable — no "looks fine" steps.

---

## T-30 min — Environment

- [ ] **Power + network**: laptop plugged in (not battery); confirm
      both wifi and a phone hotspot ready as backup.
- [ ] **Restart the laptop** if it's been up >24h. Frees memory, kills
      stale background processes.
- [ ] Close every other browser window. Quit Slack, Mail, Signal,
      Notifications. *(Avoid the demo getting interrupted by a personal
      notification.)*

## T-20 min — Servers

```bash
# Terminal A (kept open during demo)
cd C:/Users/nsand/projects/NSA-crm/backend
npm run dev
# Expect: "Server listening at http://0.0.0.0:4002"

# Terminal B (kept open during demo)
cd C:/Users/nsand/projects/NSA-crm/frontend
npm run dev
# Expect: "Local: http://localhost:5173/"
```

- [ ] Backend reachable: `curl http://localhost:4002/health` → `200`
- [ ] Frontend reachable: open http://localhost:5173 → login page renders

## T-15 min — Seed freshness

Run from `backend/`:

```bash
# Recruitment (40 candidates, 5 inbound apps, 3 groups, 20+ outbound
# conversations, range threads). Idempotent — safe to re-run.
npm run seed:recruitment
# Expect summary tail:
#   candidates created:   0
#   candidates existing:  40
#   pending_review         5
#   awaiting_assessment    6
#   passed_assessment      6

# Quoting (4 client inquiry conversations, linked to quotes@nsasa.co.za
# EmailConnection so the Quoting filter picks them up).
npx tsx scripts/seed-nsa-quote-requests.ts
# Expect tail:
#   quoting email connection: <uuid>
#   ✓ Done. inserted=0 skipped=4 total=4

# Manpower + jobs (idempotent).
node scripts/seed-nsa-contractors.cjs
node scripts/seed-nsa-jobs.cjs
```

If counts are off, run the reset and re-seed:
```bash
npm run reset:recruitment -- --yes && npm run seed:recruitment
```

## T-10 min — API smoke

Log in once via curl to verify the demo creds work:

```bash
curl -s -X POST http://localhost:4002/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"joseph@zorah.ai","password":"Dealer2026!Access"}' \
  | head -c 200
# Expect: {"success":true,"data":{"user":{"id":"35ce2d92-..."...
```

- [ ] **Recruitment filter populated**: in browser, Inbox → workflow chip
      Recruitment → Applications. Count = 5 cover letters.
- [ ] **Quoting filter populated**: workflow chip Quoting → Inquiries.
      Count = 4.
- [ ] **Auto-form banner visible**: Recruitment → Candidates →
      Awaiting Assessment tab. Banner shows with 6 candidates + next
      round-robin range.
- [ ] **Range threads work**: Recruitment → Ranges → click Brakpan
      Shooting Range → conversation thread for Group #1 shows
      2 messages (outbound + inbound).

## T-5 min — Live parse pre-warm

The live parse beats are the riskiest moments. Pre-warm them so the
first model call in the demo isn't cold.

- [ ] **Quoting pre-warm**: open any inbox conversation → Parse for
      Quote → submit → wait for the drawer → close. Don't approve;
      we just want the model to be warm.
- [ ] **Recruitment pre-warm**: this is harder because parsing creates
      a candidate row. Use the "Test Parser" page if available, or
      accept that the first recruitment parse in the demo will be the
      cold one (10-15s vs 5-8s).

If either pre-warm takes >15s, your network or the Anthropic API is
degraded — fall back to the cached paths during the demo (see
fallback notes in `FULL_DEMO_SCRIPT.md`).

## T-2 min — Browser + window

- [ ] **Browser**: Chrome or Edge, latest. *Not* Safari (some flexbox
      quirks).
- [ ] **Zoom**: 100% (Ctrl+0 to reset). 110% is the sweet spot for a
      projector — confirm with the venue.
- [ ] **Window size**: 1440px minimum. Full-screen the browser (F11)
      once you're at the login page.
- [ ] **Console clean**: F12 → Console tab → reload the page → expect
      0 errors. Yellow warnings (chunk size on TremorBarList +
      AutomotiveReports) are known and acceptable.
- [ ] **Three tabs pre-opened** in this order (so muscle memory matches
      the script):
      1. http://localhost:5173/inbox?inbox=quoting&type=inquiry
      2. http://localhost:5173/jobs
      3. http://localhost:5173/recruitment/candidates?status=awaiting_assessment
- [ ] **Notifications off** at the OS level. macOS: Do Not Disturb.
      Windows: Focus Assist > Alarms only.

## T-0 — Final visual sweep

- [ ] Inbox → Recruitment → Applications → first conversation
      (Sibusiso) opens cleanly. Email body shows the bullet-pointed
      cover letter (not a wall of text). PDF attachments listed.
- [ ] Recruitment → Groups → Group #1 → Range correspondence section
      shows the inbound range reply with 3 proposed dates + buttons.
- [ ] Contacts → 5 tabs visible: All | Clients | Manpower | Inquiries
      | Vendors. Count badges populated.

---

## During the demo — keep these visible

| Where | Why |
|---|---|
| Terminal B (`frontend dev`) | Watch for chunk reload errors |
| Terminal A (`backend dev`) | Watch for backend 500s in logs |
| Sentry dashboard (if loaded) | Catch silent client errors during demo |
| `FULL_DEMO_SCRIPT.md` (printed or second monitor) | Beat-by-beat reference |

---

## Backup plan if Claude API is degraded

Symptoms during pre-warm: parse takes >20s, or returns a 5xx, or the
drawer never opens.

1. **Quote parse**: open `/security/quote-requests` page (skipping
   inbox) and walk through an existing parsed quote. The Hilton VIP
   one is the cleanest — already at `quoted` status with line items.
2. **Recruitment parse**: the `candidate-live-parse-fallback` cache
   entry returns Sibusiso's profile when the live call fails (R.8).
   Don't change behavior — the demo flow is identical from the
   operator's perspective. Just mention "we cache recent profiles
   so the workflow stays operational" instead of "live Claude call."
3. **Both broken simultaneously**: skip the parse beats entirely.
   Lead with the inbox tour + range detail page + auto-form banner;
   the platform's value isn't only the parse moment.

If Claude is degraded for the whole demo window, send a slack/text
to the audience contact within 2 minutes — we'd rather reschedule
than fumble.

---

## Phone numbers handy

- **Nick Sandu**: <add own number>
- **Joseph (NSA primary)**: <add Joseph's number>
- **Anthropic support** (if API down): https://status.anthropic.com
- **Hotspot phone**: <add backup hotspot phone number>

---

## Post-demo

- [ ] Stop both dev servers (Ctrl+C in each terminal).
- [ ] Reset recruitment data if planning another demo same day:
      `npm run reset:recruitment -- --yes && npm run seed:recruitment`.
- [ ] Capture any issues that came up — open a R.10 work item if
      anything broke or could be smoother next time.

---

## Quick reference — what should be true at T-0

| Item | Expected |
|---|---|
| Backend port | 4002 |
| Frontend port | 5173 |
| Tenant slug | `nsa-security` |
| Login | `joseph@zorah.ai` / `Dealer2026!Access` |
| Recruitment Applications count | 5 |
| Recruitment Correspondence count | ≥15 |
| Quoting Inquiries count | 4 |
| Awaiting Assessment count | 6 |
| Manpower count | ≥6 (from R.6 promotions) |
| Banner visible | yes — auto-suggest Group #4 |
| Fallback cache key present | `candidate-live-parse-fallback` |
