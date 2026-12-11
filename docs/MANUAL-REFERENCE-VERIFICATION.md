# JSA manual unique references — verification

Date: 2026-12-11 (Asia/Karachi)

Repository: `ranaasad-dev/JSA`

Base commit: `2d79ac8c12686153428508413c527f2c351c1097`

Scope: manual unique display references, retained reference ownership, exact public search, existing admin search, and compatibility with the existing property/editor flows.

## Implementation

- `assets/js/property-details.js` supplies canonical reference normalization, comparison and new-entry validation.
- `assets/js/content-model.js` validates identity uniqueness, seeds and preserves the reference-ownership ledger, and retains legacy display IDs and UUIDs.
- `admin/property-editor.js` offers an optional manual field, conflict/status messages and copy action; successful Apply fixes the display reference to the original property identity.
- `admin/admin.js` merges current reservations when restoring content or recovery backups.
- `assets/js/property-search.js` adds an exact normalized reference criterion. Ordinary keyword search stays broad.
- `assets/js/app.js` and `gallery.html` expose the bilingual filter with URL, language, back/close and reset support.
- Scoped styles cover RTL/LTR input direction and long reference wrapping.
- Changed script/style asset URLs are versioned consistently across the six public pages and admin page.

No dependencies or paid services were added to the runtime. There is no SQL migration. The reference ledger is stored in the existing content JSON when the administrator publishes.

## Automated behavior checks

**196 checks passed across the targeted regression bundle.** The first combined run passed 195 checks and could not launch one pre-existing browser test because its default Chromium path was absent. That test was rerun with the installed Chromium executable and passed. No behavior failure remains in this bundle.

Covered test files:

```text
tests/property-reference-model.test.cjs
tests/property-manual-reference.test.cjs
tests/property-reference-flow.test.cjs
tests/property-reference-search.test.cjs
tests/property-model.test.cjs
tests/property-details.test.cjs
tests/property-search.test.cjs
tests/property-experience.test.cjs
tests/property-intake.test.cjs
tests/property-intake-editor.test.cjs
tests/backup-restore.test.cjs
tests/public-content.test.cjs
tests/public-navigation.test.cjs
```

Concrete checks include:

- Leading zero preservation; case, whitespace, dash and Urdu/Arabic digit equivalence.
- New-entry format bounds, permanent UUID-like code rejection and legacy ID compatibility.
- Duplicate detection across available, sold, hidden and locally drafted properties.
- No mutation, counter advance or permanent reservation on Add, Save draft, invalid Apply or failed whole-site validation.
- Atomic successful Apply, independent Publish and stable UUID identity.
- Manual JEA highwater behavior and other-prefix independence.
- Saved reference/UUID immutability, including tampered recovery data.
- Compatibility with a legacy listing whose original reference equals its own UUID.
- Deletion reservations, older backup restore, same-UUID ownership and cross-UUID reuse rejection.
- Explicit reservation capacity limits without silently pruning history.
- Exact-reference matching combined with category, status, city, price and area.
- Hidden/draft exclusion, sold-status behavior, invalid search criteria and unchanged property inputs.
- Existing poster text intake, local recovery, content backup, current-content loading and public navigation behavior.

The reference helper/model tests, admin manual-reference tests and exact-search tests are new. Existing tests were reused to check affected integration boundaries.

## Real browser checks

`tests/manual-reference-browser.cjs` ran the actual application scripts in headless Chromium. Authentication, content, uploads, RPC responses and images were intercepted fixtures. External requests were blocked.

**Eight surface/configuration combinations passed:**

| Surface | Viewport | Language | Mode |
|---|---|---|---|
| Admin and public | 1366 × 900 | English | Light |
| Admin and public | 390 × 844 | English | Dark |
| Admin and public | 390 × 844 | Urdu | Light |
| Admin and public | 360 × 640 | Urdu | Dark |

Verified manual references, duplicate rejection, draft recovery, successful Apply/Publish, clipboard, sticky action visibility, admin search, exact public reference filtering, WhatsApp reference and stable UUID links, sold/hidden protections, language switching, close/back navigation, URL reload and Clear filters.

The desktop admin scenario also deleted `001`, published its removal, restored an older public-content backup through the actual Restore public content UI, published that restore, and then attempted `001` for a new property. The attempted reuse was correctly rejected.

An additional focused **40-character reference** scenario passed on admin and public at **360 × 640, Urdu, dark**. The admin heading/list and public card/detail facts wrapped within the viewport. The dialog, back and sticky actions remained in view without horizontal overflow. Selected screenshots were visually reviewed.

No uncaught browser page errors were observed in these scenarios.

## Running the checks locally

The existing `tests/package.json` describes test dependencies. `jsdom` is needed for DOM tests; Playwright with Chromium is needed for browser checks. A separately installed Chromium executable can be supplied using `JSA_CHROMIUM`.

```sh
node --test tests/property-reference-model.test.cjs tests/property-manual-reference.test.cjs tests/property-reference-flow.test.cjs tests/property-reference-search.test.cjs tests/property-model.test.cjs tests/property-details.test.cjs tests/property-search.test.cjs tests/property-experience.test.cjs tests/property-intake.test.cjs tests/property-intake-editor.test.cjs tests/backup-restore.test.cjs tests/public-content.test.cjs tests/public-navigation.test.cjs
node tests/manual-reference-browser.cjs
JSA_REFERENCE_SURFACE=long node tests/manual-reference-browser.cjs
```

The last environment-variable form is for a POSIX shell. In Windows CMD, use `set "JSA_REFERENCE_SURFACE=long"` before the final node command, then `set "JSA_REFERENCE_SURFACE="` to clear it. `JSA_CHROMIUM` may likewise be set to the installed browser executable. Runtime test tools are not required to use the public website.

## Limits and deployment scope

- The implementation was prepared against the above existing GitHub commit. No live GitHub push or Netlify deployment was performed during this change.
- No live Supabase login, write, image deletion or database migration was performed. Real-backend concurrent writes and physical devices were not tested. The existing conditional publish guard on `updated_at` is preserved.
- Local drafts are per browser. References do not become an online reservation merely because someone typed them; successful Publish persists the content and reference ledger.
- References deleted before this update cannot be inferred. Current existing properties seed the ledger. Already-used reference history is then retained by the updated admin flows.
- Uniqueness is enforced through the updated admin and content validators. Direct manual database edits or running an older admin build bypass that application workflow.
- Saved references are intentionally immutable after Apply. A future rename feature would need a separate identity/alias design.
- The ledger has an explicit 10,000-entry validation limit; it fails visibly rather than silently dropping ownership history.
- Windows file-picker dialogs cannot be exercised in the Linux test environment. Package Git replay and safety checks are reported in the release package's `VERIFICATION.md`.
