# Property details intake — verification

Date: 2026-12-11 (Asia/Karachi). Repository: `ranaasad-dev/JSA`.
Base: `9dbfb4af15b2a251edcf574496ea874bbd6a608a`.

## Scope

Admin-only assisted entry from pasted, original property text. The parser proposes fields; the review panel merges selected groups into the same local draft. It does not implement OCR. Existing Apply/Publish validation and reference allocation remain the authority for saving public listings.

Runtime changes:

- `admin/property-intake.js`: bounded, dependency-free text parser.
- `admin/property-intake-panel.js`: source/preview/selection UI, local-draft-only merge.
- `admin/property-editor.js`: mounts the helper in the existing Details step.
- `admin/admin.css`: theme-variable styles and responsive suggestion cards.
- `admin/index.html`: optional helper scripts and cache-versioned changed assets.

Public HTML/JS, Supabase policies, live database, login credentials and media storage were not modified. Helper scripts are referenced only by the admin page. No OCR worker, paid service or new production dependency was added.

## Automated component and model checks

**72 passed; 0 failed; 0 skipped.**

```sh
NODE_PATH=/tmp/jsa-intake-tests/node_modules node --test \
  tests/property-intake.test.cjs \
  tests/property-intake-editor.test.cjs \
  tests/property-reference-flow.test.cjs \
  tests/category-catalogue.test.cjs \
  tests/property-details.test.cjs
```

`NODE_PATH` above identifies the isolated verification environment, not a website dependency. Developers can instead install the optional dependencies declared in `tests/package.json` and run the tests from that directory. Ordinary admin users need neither Node nor these test dependencies to use the website.

Coverage includes:

- Pump and Urdu farmhouse source text; English/Urdu/Arabic digits.
- Lakh/crore normalization, per-acre and monthly bases; price and area groups update atomically.
- Unknown units, ranges, multiple offers, malformed values, negative signs, foreign currencies and conflicting candidates are withheld.
- Sales revenue, deposits/fees and covered area are not silently treated as asking price or land area.
- Explicit property city matching; office footer addresses are excluded; full/ambiguous addresses require manual entry.
- Enabled/configured category fields, exact custom labels and protected field paths.
- Source text remains outside the property payload; no public mutation during preview or merge.
- Existing nonempty values are protected until selected. Category and city changes cannot silently retain incompatible extra fields/locality.
- Monthly/yearly rate waits for a compatible Rent/Lease transaction.
- Stale text, edited drafts, delayed city lookup and switching drafts invalidate old previews.
- Local recovery retains source text; Apply excludes that source from public content.
- Existing invalid numeric input state is cleared only for replaced fields.
- Repeated analysis stays in one draft; no new JEA reference is consumed before successful Apply.
- Existing reference collision, legacy high-water mark, local draft, validation and public search/model behavior.

## Chromium browser checks

The new `tests/admin-intake-browser.cjs` passed on final UI/parser code:

| Viewport | Language | Mode |
|---|---|---|
| 1366 × 900 | English | Light |
| 390 × 844 | English | Dark |
| 390 × 844 | Urdu | Light |
| 360 × 640 | Urdu | Dark |

These checks verified closed-by-default intake, preview without mutation, explicit existing-price/category replacement, same draft/reference, no backend write, no horizontal overflow and clickable sticky actions. Desktop light and mobile Urdu dark screenshots were inspected for readability.

Existing suites also passed after the helper was integrated:

- `tests/admin-editor-scroll-browser.cjs`: desktop/tablet/mobile, English/Urdu, classic font and larger-font stress checks; editor entry/back/steps and sticky action positions.
- `tests/admin-draft-flow-browser.cjs`: Apply vs Publish, recovery gate, legacy references, source/public snapshots and draft lifecycle.

All authentication, database, media and publication requests were local fixtures. There were no production logins, submissions or data changes.

## Package checks and installer behavior

The update patch is checked against the recorded base on both LF and Windows CRLF checkouts. Updated file bytes/index hashes are compared with the bundle manifest. Applying twice is detected by reverse-check. Dirty tracked files and untracked collisions must stop rather than overwrite work. The installer validates repository origin, main branch and patch hash before applying, creates a sibling backup, and stages only its listed paths.

The standalone CMD opens ZIP and repository folder pickers, avoiding assumptions about the browser download directory or an automatically renamed download. Native Windows dialogs were reviewed but cannot be executed in this Linux workspace; Git patch compatibility and package contents are verified separately.

The package does not commit, push, migrate the database or delete images. Deployment remains the user's GitHub/Netlify workflow.

## Practical limits

This is conservative text parsing, not a general language model or image reader. Unsupported phrasing remains for manual entry. One property per import, up to 12,000 characters and 300 nonempty lines. Availability, visual type and marla convention require admin judgment. A slow/missing city catalogue does not block manual editing or other text suggestions. These checks demonstrate the listed cases, not a guarantee that every possible poster wording is recognized.
