# JSA complete update — verification record

Prepared 8 December 2026 for `ranaasad-dev/JSA`.

Base commit: `ec4c564a8804f688b78dfe5a97fb36146a8f0fe4`.
The remote main branch was checked again while packaging and still matched this
base. This report describes local verification, not a production deployment.

## Results

| Check | Result |
| --- | --- |
| Complete Node test suite | **192 passed, 0 failed, 0 skipped** |
| Public Chromium integration, included in the 192 tests | Passed at 360px English/light, 390px Urdu/dark and 1365px desktop |
| Separate admin Chromium integration | Passed at desktop and 360px mobile, English/light and Urdu/dark |
| Static SEO Python tests | **13 passed** |
| Desktop backup Python tests | **12 passed**, with all network calls mocked |
| Current published content compatibility | Read-only downloaded record normalized and validated; branding, owner, contacts, appearance, SEO and gallery preserved |
| Final update patch replay | Passed on fresh LF and Windows-style CRLF checkouts; all 73 indexed files matched the manifest |
| Installer conflict cases (Git engine) | Dirty tracked edits and an occupied new-file path were refused; unrelated local notes remained unchanged |
| Local HTML script/stylesheet references | **169 references across 10 HTML pages resolved** |
| Theme contrast tests | All nine presets and extreme custom palettes passed the tested foreground/background combinations |
| Source whitespace | `git diff --check` passed |

The public browser test checks poster ratios, one-column mobile layout, city ID
retention, budget/area search, Like controls, WhatsApp context, zoom, back/filter
restoration, mobile menu dismissal and contact safe zones. It also covers ads and
profile albums with independent viewer and page switches.

The admin browser test creates a petrol-pump listing, checks 6 crore becomes
60,000,000 PKR, confirms explicit daily-sales units and area, decodes/compresses a
real image, pauses a mocked upload to test the busy guard, applies/publishes a
complete entry while keeping another draft private, and creates linked ads,
profile highlights and a custom category. It checks recovery after deletion,
category field-type locks, menu clear/close containment and the mobile editor's
visible bounds. Remote authentication and uploads are mocked.

## Database behaviour exercised

The test suite executes the actual SQL against local PGlite PostgreSQL, including
the combined `SUPABASE-COMPLETE-UPDATE.sql` itself. Checks include:

- Repeated installation without losing existing content, reviews, Likes or counts.
- Anonymous denial for private records and reports; existing Main Admin access.
- Pending reviews excluded from public reads, and approval/consent gating.
- Like uniqueness, Like/Unlike, hidden/missing-property and feature-toggle gates.
- Bounded analytics, duplicate suppression, retention and report date ranges.
- An injected pre-commit error rolls back the combined setup; a clean retry works.

The actual Supabase project's migration, permissions and authentication still need
their deployment checks after the user runs the SQL. No production SQL was run.

## Archives and media

Browser archive tests cover CRC/hash failures, unsafe/duplicate ZIP entries,
limits, and image references shared across properties, advertisements and profile
albums. Restore tests cover newer-editor-change detection, leaving the screen,
authorization changes and raster MIME signatures. Browser-created ZIP output was
also opened by Python's standard ZIP reader without CRC errors.

Desktop backup tests verify the standard ZIP manifest, exact image bytes and
SHA-256 hashes, supported reference coverage and deduplication, public-config
reads, host/redirect restrictions, raster MIME checks, size limits, atomic failure
cleanup and refusal to replace an existing or concurrently created output file.

The content/image archive excludes local unfinished drafts, private enquiries,
feedback, analytics and separate Firebase counters. A source-code installer backup
does not substitute for a content/image backup.

## Reproducing tests (optional developer task)

Tests are not needed to run the static production website. Their dependencies live
under `tests/`; no root npm build or Netlify build-command change is introduced.

In Windows CMD, with Node and Python installed:

```cmd
cd /d "D:\downloadaj\Chachu irfan\JSA-Live-Check\tests"
npm install
npx playwright install chromium
npm test
npm run admin-browser
cd ..
py -m unittest discover -s tests -p "test_*.py" -v
```

Optional environment variables `JSA_CHROMIUM` or `CHROMIUM_PATH` can select an
existing Chromium executable. The tests do not need a logged-in live admin
session and do not publish test properties. Test fixtures are not business data.

Verified here using Node **24.22.3**, Python **3.12.16**, Playwright **1.62.1**,
jsdom **26.1.0**, PGlite **0.6.2**, Git **2.56.1** and Chrome Headless Shell.

## Practical limits

- Windows CMD/PowerShell scripts are written for Windows PowerShell 5.1 and were
  statically reviewed. This Linux environment cannot execute the Windows dialogs.
  The actual Git operations were replayed on fresh LF and CRLF checkouts; full
  already-applied detection was checked for both working tree and index.
- Browser tests use controlled requests; these are not real-device Safari tests,
  live Supabase tests, a concurrent traffic benchmark or a Lighthouse score.
- No guarantee of zero downtime or unlimited free-plan capacity is made. Image
  size, visitor traffic, network latency and host quotas still matter.
- Counts are browser interactions/session estimates, not identified people or
  proof that calls/messages completed.
- Public image URLs are not made private by hiding a page, property or album.
- Static share metadata was refreshed from the current published SEO settings.
  Future static preview changes require the documented export/script/commit step.

## Deployment status

**No live database migration, GitHub push or Netlify deployment was performed.**
The supplied installer applies only the listed update files to the existing clone,
with checks and a source backup. The user runs the one-time SQL and reviews,
commits and pushes the update using the guide.
