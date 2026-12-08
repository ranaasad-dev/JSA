# JSA Back and Loading Update — verification

Date: 8 December 2026 (Pakistan).

Repository: `https://github.com/ranaasad-dev/JSA`.

Base: `241a5a43c8f668f6fde653a6c8cb7336443e0b82` — the user's published complete
property-catalogue update. This is a scoped follow-up to that version.

## Result

The contextual Back controls and first-paint loading fixes are implemented and
tested in the update package. The package has not been pushed or deployed by the
assistant. Apply it to the existing clone, review the staged changes, commit and
push to the existing `main` branch.

**No SQL migration is required for this update.** It does not change Supabase
configuration, the admin account, published business records, images, or database
policies. The existing draft recovery and publishing workflow remain in place.

## Completed tests

| Check | Result |
| --- | --- |
| Complete Node test suite | **205 passed; 0 failed, 0 skipped** |
| Existing admin browser regression | **Passed** in actual headless Chromium |
| New admin navigation/loading browser regression | **Passed** in actual headless Chromium |
| Python backup and static SEO regressions | **25 passed** |
| Changed/new JavaScript syntax | **16 files passed** |
| Whitespace/patch validation | `git diff --check` passed |

The Node total includes the existing property, catalogue, engagement, backup,
theme, and feature-control regressions; 28 public-content tests; eight loading
tests; the focused public navigation browser test; and the public browsing test
at 360px English/light, 390px Urdu/dark, and 1365px desktop English/light.

The eight loading tests include the canonical inline-source check and seven
actual Chromium cases. Their contrast case verified 72 computed text/background
combinations across nine public palettes and light/dark modes at a minimum of
4.5:1. Reduced-motion behavior was also checked.

## Back behavior verified

- Public Home hides its Back control without a known internal predecessor.
  Native browser Back at the true root can leave the website normally.
- Same-tab internal page navigation has a known return path. Unknown external
  history is not treated as a safe in-site destination.
- `.html` URLs, clean aliases, trailing slashes, and a GitHub project base are
  recognized without escaping the configured website base.
- Property, advertisement and profile-post direct links seed their own list
  return path. Reload does not repeatedly add viewer entries.
- Property and collection Back buttons close the viewer and restore the list.
  The linked-advertisement flow returns through the property list to the
  original advertisement viewer.
- Closing the property search layer preserves selected filters, results, and
  typed but unapplied input. The existing list/scroll restoration remains.
- Menu, developer, owner, memorial and feedback dialogs can be closed with
  contextual Back. Unfinished feedback stays in the same page's form; leaving
  the document triggers a native unsaved-input warning after interaction.
- Admin Back/Forward covers sections, deliberate property-editor steps,
  editor/list transitions, advertisements, profile posts, and categories.
  Draft values and list filters are preserved; deleted draft IDs are not
  recreated by returning through history.
- Admin direct section links have an Overview return route. Reload reuses the
  managed entry; malformed hashes safely fall back to Overview.
- Active admin operations and unsaved private enquiry notes prevent navigation
  that would discard the open work. The native Back guard was exercised.
- Mobile admin menu and display settings close before the underlying section.
  Back, Overview and Publish remain usable while scrolling at 360 × 800.
- Sign-in/loading and password recovery have explicit local return links. The
  existing password-recovery token/session behavior is unchanged.

## Loading behavior verified

The original blank-background condition was reproduced by withholding an
upstream script: the old loader depended on that script and render-blocking
styles before it could appear. The new small inline interface paints before
external resources are ready.

- All six public pages use matching critical styles/bootstrap source.
- Deliberately stalled scripts, CSS and fonts still leave a visible loading
  message. Readiness waits for current rendered content and required CSS,
  without waiting for property images or web fonts.
- Slow-start, timeout, offline and missing-resource states have clear recovery
  controls. Retry was exercised, rather than only checked for visibility.
- Shared property, advertisement and profile links with a failed stylesheet
  cannot leave a modal above the error screen or make Retry unclickable.
  Retrying retains the selected URL and opens the appropriate viewer without
  adding duplicate history.
- Repeated loading/error suspension preserves dialog state and scroll. Dialogs
  resume only after the page is confirmed ready.
- Departing requests are aborted or invalidated. Returning pages verify the
  published version before revealing cached content; a changed version waits
  for a fresh render, and failed verification stays masked with Retry.
- Admin loading remains visible with delayed main CSS or a missing essential
  script. Session checking, anonymous sign-in, auth failure and workspace
  loading were exercised. Header/workspace controls stay hidden until ready.

Desktop, mobile Urdu/dark, first-paint loading and resource-error screenshots
were visually inspected. Back controls and the loading card had no horizontal
clipping in the tested views. Existing mobile Call/WhatsApp positions were kept.

## Package checks

The installer uses a ZIP picker followed by an existing-repository folder picker
so the ZIP need not be in a guessed download directory. It validates the JSA
origin, `main` branch, manifest paths and patch checksum; refuses tracked edits
or conflicting untracked target files; fetches using fast-forward-only merge;
backs up affected source files; checks the patch before staging it.

The final package is replayed on fresh LF and Windows-style CRLF checkouts.
Checks compare every staged Git blob with the package manifest, preserve an
unrelated local file, verify already-applied detection, and reject a dirty
tracked edit or a new-file collision without overwriting them. ZIP CRC and
SHA-256 are checked as part of packaging.

The installer prints the commit/push commands. It does not execute SQL, reset,
stash, commit, push, deploy, or delete the image library.

## Practical limits

- Browser test backend, authentication and storage responses were intercepted
  or served by local fixtures. No production Supabase mutation or live account
  sign-in was performed for this verification.
- Actual cross-document Back was tested. This browser runtime reported
  `persisted=false` even in a local-server-only fixture, so native BFCache reuse
  itself was not verified. Its unchanged/changed/failed freshness lifecycle was
  exercised with deterministic page-transition events, including in Chromium.
- Windows-style Git line endings and installer source were checked. Native
  Windows PowerShell dialogs were not executed in this Linux environment.
- This update resolves empty loading and recovery behavior; network latency,
  hosting availability, and Supabase response time can still affect load time.
- Source changes become public after the user applies, commits and pushes this
  update and the existing Netlify deployment completes.
