# Share preview and Add property recovery — verification

Date: 11 December 2026. Original remote baseline: `2d79ac8c12686153428508413c527f2c351c1097` in `ranaasad-dev/JSA`. A final read-only fetch found the previous manual-reference update now published at `41e98694542206880c8f7b5f57d4e15c78e9ef5e`; its tree exactly matches the tested incremental prerequisite `6dbb6ddc8fd28826c84a06dc62f4ad1ad3882cb4`. This update supports a clean copy of that baseline and the previously delivered manual-reference update. The installer verifies patch applicability; it does not replace the project wholesale.

## Scope and checks performed

**159 focused automated checks passed, zero failed/skipped.** Executed together:

```sh
NODE_PATH=/tmp/jsa-manual-reference-tests/node_modules node --test \
  tests/share-preview-admin.test.cjs tests/share-preview-edge.test.cjs \
  tests/share-preview-media.test.cjs tests/media-tools.test.cjs \
  tests/property-experience.test.cjs tests/property-manual-reference.test.cjs \
  tests/property-reference-model.test.cjs tests/property-reference-search.test.cjs \
  tests/property-reference-flow.test.cjs
```

Checks cover actual Edge handler metadata generation and failure fallback, current saved versus unsaved images, safe HTML text, invalid/oversized media, no ordinary-browser backend read, old-tag cleanup, current version headers, bounded reads/timeouts, unique filenames, full-poster fitting, and the unchanged manual-reference/search protections.

## Real Chromium checks with intercepted services

`tests/share-preview-browser.cjs` passed in four combinations:

| Viewport | Language | Theme/font |
| --- | --- | --- |
| 1366 × 900 | English | Light / Modern |
| 390 × 844 | English | Dark / Modern |
| 390 × 844 | Urdu | Light / Classic |
| 360 × 640 | Urdu | Dark / Classic |

Verified: all five admin stylesheets finish startup; actual canvas conversion creates a 1200 × 630 JPEG; portrait top and bottom remain visible; unique storage paths; upload is separate from Publish; reopening the section preserves local changes; current published checks use the actual Edge handler; missing marker/fallback/503/mismatched saved image are not labelled successful; failed uploads retain previous poster; old-image cleanup waits for Publish; sticky Back/Publish stay usable; long text/RTL cause no horizontal overflow. Screenshots were visually inspected. No browser runtime errors.

`tests/admin-draft-flow-browser.cjs` passed after extending it for a controlled slow upload and saved recovery. Add is explicitly disabled while a lock exists; the sticky reason and Review button remain outside the inert editor; Review focuses recovery without modifying its stored JSON; English and Urdu both work; Restore unlocks Add; completed upload unlocks Add. Matching/stale recovery, draft backup, Apply/Publish separation and legacy references also passed. The user independently confirmed Restore fixed their reported Add issue.

A further recovery-notice layout check passed at 390 × 844 English/light and 360 × 640 Urdu/dark: sticky notice and the 44 px Review button stayed inside the viewport and hit-test actionable after scrolling, with zero horizontal overflow or writes. Urdu was explicitly selected after reload; language persistence was not changed.

Browser tests use mocked auth/database/storage. They do not sign into or mutate production. A separate read-only public Supabase projection check returned HTTP 200 for the fields used by the function; no database write was performed.

## Publication limits

The implementation is prepared and locally verified, not pushed or deployed by this session. Actual Netlify function discovery/routing and the connected deployment still require the normal Git push and deployment. The admin's **Check published preview** reports whether the deployed server returns the current setting. WhatsApp/Facebook may retain prior cards in their own cache; tests cannot force or certify refresh of an existing chat message. This is one global website preview, not per-property crawler rendering.

No SQL migration, service-role key, new database, reference reset, or bulk media deletion is introduced. Existing access control, optimistic Publish conflict detection, feature toggles and media reference checks are preserved. The static fallback artwork is bundled with the site so replacing/deleting an old uploaded preview does not break fallback tags.

## Installer checks

The delivery contains combined and incremental patches. Hash verification, repository identity, branch checks, dirty tracked work rejection, safe fast-forward, patch preflight, untracked collision protection and source backups precede application. Only explicit changed paths are staged. An already-applied update is recognized; partial/mixed staging is not reported as ready to commit. `git --no-pager diff --cached --stat` avoids leaving a beginner in Git's pager.

Patch application is replayed on clean LF and Windows-style CRLF copies with and without the prior manual-reference update, and on rerun/partial staging cases. Native Windows file-picker interaction cannot be run in this Linux verification environment; PowerShell/CMD files are supplied with Windows line endings and PowerShell 5.1 syntax.
