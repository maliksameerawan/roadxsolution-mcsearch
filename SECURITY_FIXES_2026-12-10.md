# Security fixes — 2026-12-10 (audit follow-up)

Applies the 2026-12-10 audit findings to RoadxSolution-mcsearch.
Backups before any change: `~/workspace/backups/mcsearch-20261210-preaudit.tar.gz`
and `/tmp/mcsearch-backup-20261210-004652`.
All fixes were tested with the Flask test client against a throwaway DB
(`/tmp/test_mc.py`, 33 checks, all passing) plus a legacy-DB migration test
(`/tmp/test_migrate.py`). The live app was never run with production secrets
and nothing was deployed or pushed. Working tree already had unrelated
uncommitted changes (safer.py SMS makes, static/, base.html, etc.) before
this work — those were left untouched.

## Fixed

### H1 — Password-reset codes stored/displayed in plaintext (HIGH)
- `password_resets.code` replaced by `code_hash` (Werkzeug hash, same pattern
  as login OTP / signup codes). `/forgot` stores only the hash; `/reset`
  fetches the newest live row and verifies with `check_password_hash` — the
  plaintext code is never stored, logged, or matched in SQL.
- `db.py` migration: existing DBs gain `code_hash`; any live plaintext code
  is invalidated (`used=1`) and the old value blanked. Verified on a
  legacy-schema DB.
- **New admin flow:** the Admin page lists reset requests only (user, time,
  expiry, used) — no code is ever selected or rendered there. The admin
  presses **Generate code** on a request (`POST /admin/reset-code`); a fresh
  code is created (invalidating any earlier live code for that user), its
  hash stored, and the code shown to the admin **once** in a flash message
  (same shown-once pattern as the admin-generated demo password). The admin
  relays it to the user, who enters it on the Reset Password page within
  15 minutes. The code is never shown again anywhere.

### H2 — Open signup / Demo scan abuse (HIGH)
- **Admin-issued invite code:** when `ROAD_SIGNUP_INVITE_CODE` is set in the
  Render dashboard, signup requires it (constant-time compare, checked
  before any DB lookup or code send; field shown on the signup form only
  when the gate is on). Admin manual creation bypasses it. When unset,
  signup stays open (see Blocked/CAPTCHA below).
- **Demo daily quotas:** Demo accounts get at most **10,000 MCs/day** in
  scans and **500 USDOTs/day** in Motus runs, counted from rows started
  today; a resume costs nothing extra (its MCs were counted at start).
  Lifetime/admin unlimited.
- CAPTCHA was **not** added — it needs a third-party key Zack must supply
  (see Blocked).

### M3 — SMTP STARTTLS fallback to plaintext (MEDIUM)
- Removed the `try/except SMTPException: pass` around `starttls()` in both
  `_send_login_otp_email` and `_send_signup_verify_email`. A STARTTLS
  failure now fails the send with the existing "Could not send the login
  code" message. Local plain-SMTP relays no longer work — that is intended.

### M4 — Delete-account needs no password (MEDIUM)
- Settings delete form now has a current-password field; the server
  re-checks it with `check_password_hash` before deleting. Wrong password
  leaves the account untouched. Admin accounts still cannot be deleted.

### M5 — Per-email-only rate limits (MEDIUM)
- Added per-IP limits (20/hour) alongside the per-email limits on
  `/forgot`, OTP-code request, signup first-code request and resend, and
  `/reset` guesses.

### L1 — Long-lived sessions, Remember-me checked by default (LOW)
- Both Remember-me checkboxes (login + signup) are now **unchecked** by
  default. Session lifetime (30 days) and admin behaviour unchanged.
  Follow-up (not done): step-up auth / shorter lifetime — Zack's call.

### L2 — Pending TOTP secret in session cookie + Admin page (LOW)
- The unconfirmed secret now lives server-side in a new
  `totp_pending_secrets` row (user id, 10-minute life, shown flag),
  encrypted with `_totp_store_secret` when `ROAD_TOTP_KEY` is set. The
  session holds only a flag. The Admin page shows the secret in full on
  the **first** load after setup, then masks it (confirm/cancel still work
  from the DB row). Cancel deletes the row.

### L3 — Unpinned transitives, no lockfile/audit (LOW)
- `pip-audit` run against `requirements.txt`: **no known vulnerabilities
  found** (pip-audit 2.10.1). `requirements-lock.txt` added (20 packages,
  incl. transitives, from a clean venv). `render.yaml` build now runs
  `pip-audit -r requirements.txt` (non-blocking — logs findings, never
  fails the deploy). No dependency was bumped (gunicorn stays 22.0.0).

### L4 — CSV export formula injection (LOW)
- Every cell in `_carriers_csv` goes through `_csv_safe`: values starting
  (after whitespace) with `= + - @` are prefixed with a single quote.

### L5 — No Cache-Control on dynamic pages (LOW)
- `private, no-store` on all non-static responses; static assets keep
  `public, max-age=3600`.

### L7 — Authenticated APIs mostly un-rate-limited; 10 MB body cap (LOW)
- Per-user limits added: `/api/status` and `/api/motus-status` 180/min,
  `/api/reference` 60/min, `/api/scan-csv` 30/hour, star/call-status
  120/hour, stop/resume/motus-stop 30/hour, data export 10/hour,
  notes writes and settings writes 60/hour. Existing scan/Motus/login
  limits untouched.
- `MAX_CONTENT_LENGTH` lowered 10 MB → **2 MB** (every legitimate body in
  this app is a small form/JSON payload).

### M2 (partial) — TOTP plaintext fallback: dashboard visibility
- The Admin page now shows the TOTP encryption status ("ON" only when a
  valid `ROAD_TOTP_KEY` is set). `ROAD_TOTP_KEY` and
  `ROAD_SIGNUP_INVITE_CODE` added to `render.yaml` as `sync: false`
  (Zack sets them in the dashboard; never committed).

## Verified in code, no change (per task)
- **M1 — hardcoded fallback SECRET_KEY:** HEAD already fails fast
  (`app.py:59-78` — refuses to start in production without `SECRET_KEY`).
  Confirmed in git history: initial commit `f08a7b8`, `app.py:29`,
  `app.secret_key = os.environ.get("SECRET_KEY") or "dev-secret-change-me"`.
  No history rewrite, no rotation — see Blocked.

## Blocked — needs Zack
1. **M1 history rewrite + SECRET_KEY rotation.** The hardcoded key is in
   public git history. Rewriting history and rotating the key logs
   everyone out. Zack must confirm: (a) did the app ever run without
   `SECRET_KEY` set (i.e. was the fallback ever live)? (b) does he approve
   a history rewrite + rotation?
2. **M2 fail-closed TOTP.** Patch prepared and verified (refuses to start
   without a valid key; imports fine with one) at
   `patches/totp-fail-closed.patch`. Do NOT apply until Zack confirms a
   valid `ROAD_TOTP_KEY` is set in the Render dashboard (Admin page shows
   "TOTP secret encryption: ON"). A bad/missing key after applying takes
   the site down.
3. **M6 ephemeral SQLite → Postgres/persistent disk.** No migration done —
   paid Postgres / disk is a cost decision. Data is still lost on Render
   restart/redeploy (free tier). Needs Zack's decision + cost approval.
4. **L6 Cloudflare Worker auth.** Patch prepared and verified (applies
   cleanly, parses) at `patches/cloudflare-worker-auth.patch`: Worker
   checks an `X-Roadx-Relay-Secret` header against a Worker secret, and
   `safer.py` sends it from `ROAD_RELAY_SECRET`. Needs Zack's approval to
   redeploy the Worker AND set `ROAD_RELAY_SECRET` in Render at the same
   time — applying one side alone breaks the relay (Worker 403s) or
   leaves it open.
5. **H2 CAPTCHA.** Not implemented — needs a reCAPTCHA/hCaptcha site key +
   secret key that only Zack can create in his own account. Invite code +
   Demo daily quotas are the implemented gate instead.

## Files changed
- `app.py` (+435/−), `db.py`, `render.yaml`, `templates/admin.html`,
  `templates/login.html`, `templates/settings.html`
- New: `requirements-lock.txt`, `patches/totp-fail-closed.patch`,
  `patches/cloudflare-worker-auth.patch`, this file.
- Not committed or pushed — deploy/push is Zack's call.
