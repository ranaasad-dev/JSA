# Admin editor and reference update — verification

Date: 8 December 2026

Base repository: `ranaasad-dev/JSA`

Base commit: `304ead49ab7b13cf4b5d03c6466e06bf122a7b16`

## Scope and observed causes

The patch addresses editor viewport/action access, property reference assignment,
and discovery/recovery of unfinished local drafts. It does not add a new hosting
service, replace the existing Supabase project or migrate database records.

1. Editor navigation rerendered and called `scrollIntoView({block:'start'})`,
   while both document scroll padding and panel scroll margin reserved sticky
   offsets. At intermediate widths, the listing could also sit above the editor.
   The patch uses a single measured offset, focuses without an additional scroll,
   and gives an active property/poster editor the full available content width.
2. `Add property` previously called `reserveReference()` and changed the
   publication content counter immediately. New drafts now keep a stable internal
   UUID but no official JEA reference. A complete Apply validates a candidate
   content copy before assigning its reference and advancing the counter.
3. An unresolved saved recovery caused `saveRecovery()` to return false while
   the user could still enter new edits. A subsequent reload or recovery could
   lose that new in-memory work. Pending recovery now makes the editor inert and
   disables Apply/Save/Publish until Restore or an explicit discard decision.
   The visible recovery download and other recovery actions remain accessible.

## Runtime behavior checked

- Property, advertisement and profile-poster editors use the existing sticky
  action bar for Save draft, Apply, Publish and navigation. Reload and content
  Backup remain available under More while editing.
- More supports Escape and outside click. Actions target data attributes, not
  English text, so the same controls work in Urdu.
- Opening a form/step positions its start below the measured sticky surfaces;
  ordinary typing does not initiate scrolling. Returning to the list keeps
  existing navigation/history and draft behavior.
- No new official reference is consumed by Add, Save draft, incomplete Apply,
  failed whole-content validation, or discard of a new unnumbered draft.
- Successful Apply allocates once. Existing and recovered legacy IDs/UUIDs and
  the saved reference counter are retained. Conflicting recovered references
  produce an error without overwriting either item or silently renumbering it.
- Published and pending versions are compared with the last successful server
  snapshot. Applying an edit to an existing live listing does not claim the
  published record disappeared. The baseline changes only after successful load
  or a successful publish response.
- Local drafts are searchable and directly reachable through Local drafts (n),
  which clears restrictive list filters. New drafts have explanatory labels,
  timestamp and no misleading official reference.
- Saved recovery is preserved while the user decides; Download draft exports
  the pending recovery. Matching-stamp Restore and stale individual-draft
  recovery both preserve drafts. Stale recovery leaves current site settings
  intact. Unapplied drafts are excluded from the published payload.

## Automated checks

### Node integration checks: 45 passed, 0 failed or skipped

- `tests/property-reference-flow.test.cjs`: 12 cases against the actual editor
  and model, including nine Adds with no reference consumption, atomic Apply,
  global validation rejection, publication status, legacy recovery, collisions,
  individual discard, navigation guard, recovery round-trip and number limits.
- Existing `backup-restore`, `category-catalogue`, `property-model` and
  `property-details` suites: 33 checks covering recovery compatibility,
  normalization, reference high-water preservation, numeric/category validation,
  duplicate identifiers and publishing boundaries.

### Browser checks

- `tests/admin-draft-flow-browser.cjs`: complete mocked Add → Apply → Publish
  flow, invalid Apply, selected-draft discard, pending recovery download/lock,
  matching and stale recovery, preserved JEA-009/UUID/counter 10, then new
  JEA-010 assignment.
- `tests/admin-editor-scroll-browser.cjs`: 1366×768, 1024×768, 360×800 and
  360×640, each in English and Urdu. Urdu cases also use dark mode. All three
  property/ad/profile editors are checked. Actual pointer hit tests verify
  sticky actions at entry and after scrolling, not just DOM visibility.
- Additional classic Urdu checks at the supported 18px admin setting and a
  forced 22px stress setting with an empty catalogue at 360×640.
- Existing `tests/admin-browser.cjs` passed for property fields, uploads,
  category details, advertisement links, albums, publication isolation and
  mobile/Urdu controls.
- Existing `tests/admin-navigation-browser.cjs` passed for sections, step/list
  history, Back/Forward, typed data, filters, busy upload guards, private-note
  guards, loading failures, mobile menus and sticky navigation.

JavaScript syntax and whitespace checks are included. Changed admin asset URLs
use `20261208-editor-reference` so a deployed HTML page requests the updated
CSS/scripts rather than their previous URLs.

## Reproducing checks

Use the development dependencies declared in `tests/package.json`. The website
itself does not require Node or these test packages to run on Netlify.

```sh
node --test tests/property-reference-flow.test.cjs tests/backup-restore.test.cjs tests/category-catalogue.test.cjs tests/property-model.test.cjs tests/property-details.test.cjs
node tests/admin-draft-flow-browser.cjs
node tests/admin-editor-scroll-browser.cjs
node tests/admin-browser.cjs
node tests/admin-navigation-browser.cjs
```

Browser suites accept `CHROMIUM_PATH` for an installed Chromium executable.
They intercept external requests and mock authentication, storage and database
calls. No user's live content, image, account or database was changed by tests.

## Delivery and limits

The ZIP contains a Git patch, a manifest with the base commit and file hashes,
and full copies of affected files for review. Its CMD/PowerShell installer
selects the downloaded ZIP and the existing Git repository, checks clean tracked
state and file collisions, fetches/fast-forwards main, checks the patch, backs up
affected code files and stages only the patch. The user reviews, commits and
pushes through the existing workflow.

The sibling source backup is not a browser-draft or Supabase media backup. The
Roman Urdu guide explains how to download drafts before updating. No SQL is
required and no browser data is cleared.

This is tested local code, not a claim that deployment already happened.
Physical Android/iOS keyboards and native Windows file-picker execution were
not available for validation. Desktop Chromium viewport and font checks cover
layout behavior; browser-local drafts still require the same origin/profile or
an exported recovery file to resume on another device.
