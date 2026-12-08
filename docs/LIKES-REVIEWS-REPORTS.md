# Likes, moderated reviews and visitor reports

This update uses the existing Supabase project. It does not create a new account,
database or hosting service, and the static website does not need a new build tool.
No migration in this package has been run against the live project by the assistant.

## One-time setup

1. Keep a current content and image backup.
2. Open the **existing** Supabase project used in `assets/js/supabase-config.js`.
3. Open **SQL Editor → New query**. Paste the complete contents of
   **`SUPABASE-COMPLETE-UPDATE.sql`**, then click **Run** once. This is the single
   recommended setup file for this update. Use the existing live project, whose
   original `jsa_content` table, image bucket and admin policies are already set up.
   **Do not rerun `ADMIN-SETUP.sql` for this update.**
4. Publish the website code update using the supplied Git/CMD instructions.
5. Sign in to the website's normal admin panel and open **Website controls**.
   Set **Property Like button**, **Public Like counts**, **Feedback form**,
   **Approved customer reviews** and **Visitor reports** as required, then publish.

The combined setup can be run again and retains previously collected data. It
wraps both feature setups in one transaction, so an error before the final commit
does not leave one feature partially installed. `FEEDBACK-SETUP.sql` and
`ENGAGEMENT-SETUP.sql` are included as developer reference; do not run all three
files as separate setup steps. The combined file reuses the Main Admin UUID:
`ab917e3a-1d14-42c1-bcc2-2cd20e481900`. They do not replace account credentials.
Do not put a Supabase service-role key or admin password into website files.

### Asaan Roman Urdu

Apne **maujooda Supabase project** ke SQL Editor mein
**SUPABASE-COMPLETE-UPDATE.sql** ki poori file ek baar Run karein. Naya project
banane ya ADMIN-SETUP.sql dobara chalane ki zaroorat nahi. Yeh SQL setup sirf
pehli baar karna hai. Uske baad likes aur feedback seedha
Supabase mein save honge. Har Like ya review par GitHub push nahi karna.
Admin mein **Reviews & feedback** se raye approve/reject karein aur **Reports**
mein visits aur property interest dekhein. Agar SQL setup baqi ho to yeh panels
unavailable ka message dikhayenge; property browsing/editing apni jagah chalegi.

## What each control does

| Control | Effect |
| --- | --- |
| Property Like button | Enables Like/Unlike on visible properties. The database also rejects writes when disabled. |
| Public Like counts | Shows totals beside Like buttons. Turning this off retains Like state and private admin reports. |
| Feedback form | Allows visitors to submit a review for approval. New submissions are rejected by the database when off. |
| Approved customer reviews | Shows only approved reviews on Home and Contact. Turning it off retains all moderation records. |
| Visitor reports | Enables new aggregate event collection. Previously collected reports remain visible to the Main Admin. |

Parent page/site controls are respected. Disabling a feature is not deletion.
Turning a category filter off does not hide that category's existing properties.

## Likes

- Each property uses its immutable internal UID, or its established reference for
  older records. Changing a poster or title does not reset its Likes.
- The browser stores a random token. One active Like is stored per property/token.
  Like/Unlike requests set a state; the visitor cannot submit an arbitrary total.
- Multiple cards/viewers for one property stay synchronized. Counts are requested
  in batches of up to 50 visible properties, not one request per card.
- Failed requests do not show a successful Like. Unknown counts are left blank,
  not presented as zero. Cached counts are refreshed on return to the page.
- These are browser interactions, **not verified unique people**. Clearing browser
  storage, private browsing or another device may create a new token. No liker's
  name or phone number is obtained. The limits are basic abuse mitigation, not a
  guarantee against deliberately generated guest identities.

## Reviews and moderation

- The short form collects display name, optional city, 1–5 rating, message and
  permission for public display. A property-specific form includes its reference.
- All new submissions enter **Pending**. Visitors cannot set an approved status.
- The normal Main Admin account can view Pending/Approved/Rejected and approve,
  reject, move back to Pending or delete. Review text itself is not rewritten by
  the moderation screen.
- Anonymous visitors cannot query the private review table. The public RPC returns
  only approved, consented review fields and never the anti-abuse browser hash.
- Basic safeguards: maximum 100 accepted submissions per day globally, 3 per
  browser token per day, a 2-minute cooldown, length validation and a honeypot.
  A malicious visitor can rotate tokens; manual approval remains essential.
- A failed submission preserves the text in the open form. Approved public reviews
  load in small batches and recheck after returning to the page after a minute.

## Private visitor reports

The reports panel uses one bounded, Main-Admin-only RPC. It shows a 7, 30 or
90-day range in **Asia/Karachi** time:

- Estimated browser sessions (30-minute inactivity window).
- Page views, explicit searches and searches returning zero results.
- Property opens and property-specific WhatsApp/Call clicks.
- Current Like totals across all dates (clearly separate from the chosen range).
- Up to 100 properties ranked by opens and current Likes; per-page and daily tables.

Clicks do not prove a phone call or WhatsApp message was completed. Sessions are
not verified people; browser storage limits, ad blockers, Do Not Track, offline
visits and rejected duplicate/rate-limited events can reduce the measured totals.
Counts begin when this feature is installed; previous traffic cannot be rebuilt.

No raw search phrase, IP, name, email, telephone number or full URL is accepted by
the analytics RPC. Provider-level infrastructure logs are outside this feature.
Random session hashes and event dedupe records older than 2 hours are removed on
the next accepted collection attempt. Daily aggregates older than 365 days are
removed on subsequent collection. Old property references may remain in private
historical aggregates after a listing is deleted, but cannot reopen a deleted
public listing. Like rows remain until Unlike; disabled listings retain them.

There is no permanent realtime subscription. Events are small nonblocking requests;
the reports panel refreshes when opened, when its range changes or on Refresh.
Like, review and analytics failures do not change the site's content-loading state.

## Permissions and testing

The main security decisions run in PostgreSQL, not just by hiding buttons:

- Raw Like/analytics/guard tables are unavailable to anonymous visitors.
- Public RPC execution is explicitly granted only where required.
- Definer functions use an empty `search_path` and schema-qualified tables.
- The report RPC checks the existing Main Admin UUID inside its function.
- Review moderation has RLS and column-level grants: only status can be updated.
- Hidden/draft/missing properties and disabled page/site controls are rejected by
  the Like API. Visitor clients cannot insert arbitrary property IDs.

`tests/engagement-sql.test.cjs` executes the actual SQL migrations in local PGlite
PostgreSQL, including repeat installation, anonymous-deny/admin-allow cases,
review approval, toggles, Like uniqueness, limits, analytics dedupe and retention.
`tests/complete-setup-sql.test.cjs` executes the combined setup itself, repeats it
without losing data, verifies its permissions and switches, and checks full
rollback after an injected error before commit.
`tests/engagement-client.test.cjs` uses jsdom for request failure, late response,
duplicate controls, language, privacy, safe text rendering and form preservation.
These are local tests, not a live Supabase migration or production load test.

Optional test-only packages are `@electric-sql/pglite` and `jsdom`. With those
installed in a test environment:

```cmd
node --test tests/engagement-sql.test.cjs tests/complete-setup-sql.test.cjs tests/engagement-client.test.cjs
```

Before launch, verify using the real website that a new visitor review is Pending,
only the Main Admin can approve it, the approved review becomes public, Like/Unlike
works, toggles behave correctly, and the Reports panel receives new test activity.
