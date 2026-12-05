# Current content loading and collapsible property search

Prepared for the existing `ranaasad-dev/JSA` repository, based on commit
`bce3cac` (Add property search and filters), on 5 December 2026.

## Public loading behavior

- Public pages no longer load bundled `site-content.js` as a fallback. The
  administrator's published Supabase record is the source used by the public UI.
- A small bilingual loading state masks the page until current content has been
  fetched, normalized, validated and rendered. A failed or invalid request shows
  a retry button; it never silently displays an older bundled record.
- The 15-second request deadline covers the response body as well as headers.
  It is a maximum wait for a stalled request, not an intentional loading delay.
- Initial retry reloads the page to recover missing application handlers.
  After a successful render, retries fetch and replace the content in place.
- Refetches replace the prior content instead of merging deleted fields back.
  Concurrent refreshes are deduplicated. Returning to a visible/focused tab
  checks for updates if its last successful fetch is at least 60 seconds old.
  An online event or a back/forward-cache restore also triggers a fresh read.
- An already open, continuously focused tab is not a realtime subscription.
  Reload it to fetch a just-published change immediately.

## Initial download work

- The Urdu font stylesheet is nonblocking. System fallback text can appear
  while the font downloads; the text content itself comes from the current record.
- Firebase SDK imports, authentication and live counter subscriptions begin
  when the memorial dialog is first opened, instead of on every page visit.
- Old hardcoded memorial image URLs are no longer fetched before content arrives.
- Changed public scripts and styles have a versioned URL. `_headers` requests
  revalidation of Netlify-served HTML, JavaScript and CSS. Images retain normal
  caching; existing uploads use new object paths when replaced in the admin UI.

These changes reduce avoidable frontend work. They do not guarantee a particular
load time: the database response, network and image sizes still matter.

## Property search

- The entire filter panel, including categories, starts closed in the HTML.
- A search icon and bilingual button open it. Close and Escape return focus to
  that button. Opening focuses the search field or an invalid field.
- A valid search displays its results and closes the panel. An invalid search
  stays open and identifies the invalid field.
- Applied settings remain intact when the panel is closed or reopened. A count
  and a Clear filters action remain accessible while it is closed.
- Existing category, status, location, price, area, sorting, pagination and
  per-property WhatsApp behavior remain available.

## Scope

No Supabase schema, database record, storage object, admin account or secret is
changed by this patch. `site-content.js` remains available to the existing admin
workflow. The current GitHub repository and hosting setup remain in use.

## Verification

Run from the repository root with Node installed:

```sh
node --test tests/property-search.test.cjs tests/public-content.test.cjs
node --check assets/js/app.js
node --check assets/js/remote-content.js
git diff --check
```

The content tests use the actual loader and model with a fake DOM, deterministic
clock and mocked fetch. They cover failure modes, body timeouts, retries,
replacement semantics, cache restores, request deduplication and rendering gates.
They make no production database writes.

Automated checks passed when this patch was prepared. A visual browser check
could not be completed in the preparation environment because its cloud browser
could not reach the local development server.

After deployment, open Properties and check that the button is visible but the
form is closed; open it, search, reopen it and clear filters. Check both Urdu
and English on a phone. Reload a page after publishing an ordinary content
update and confirm that the latest values appear. An offline reload should show
the retry state rather than an old property list.

Netlify custom-header syntax reference:
https://docs.netlify.com/manage/routing/headers/
