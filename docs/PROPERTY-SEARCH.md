# Property search and poster catalogue

This update extends the existing **ranaasad-dev/JSA** website on GitHub Pages and its existing Supabase content. It introduces no package dependencies, SQL migration, new database, or changes to access policies.

## Visitor experience

- Search property titles, locations, and references, then combine category, availability, total-price, and area filters.
- **Available and Sold listings are both shown by default.** Visitors can select either status.
- Sort by recently updated, price, or area, or restore the original order. Unknown numeric values sort last.
- Area ranges and area sorting require an explicit unit and compare records in that same unit. No conversion between acres, kanal, marla, square feet, or square metres is assumed. A listing entered in kanal will not match an acre filter.
- Open a result to read its full poster and browse additional photos. The WhatsApp button below the poster prepares an enquiry containing that property's reference and details. The visitor sends the message themselves.

## Enter searchable information in Admin

Open **Properties & gallery**, expand a listing, and complete **Price & area search**:

| Field | Stored value |
|---|---|
| `pricePkr` | Positive number: the **total asking price in Pakistani rupees**, or `null` when unknown. For example, 25 lakh is `2500000`. Do not enter a per-acre rate. |
| `landArea` | Positive number, including decimals, or `null` when unknown. |
| `landUnit` | `acre`, `kanal`, `marla`, `sqft`, or `sqm`. Leave it empty when area is unknown. |

Enter area and its unit together. Invalid numbers or incomplete area/unit pairs prevent publishing. Invalid numeric drafts preserve the previous valid value until corrected.

Upload the poster using the existing image controls and make it the **Cover**, the first image. Publish changes through the existing admin workflow.

For old listings, enter verified numeric values once, checking the poster and existing details. The update does **not** extract numbers from image text or guess values from old text. Legacy `demand` and `size` remain saved and are the display fallback until verified numeric values are entered. Numeric values then drive the displayed price/area, search, and sorting. Listings lacking the relevant number remain visible without that range filter, but cannot match it.

## Performance and scope

Filtering and sorting run in the browser. The first **12 matching cards** are rendered initially; **Show more** adds another 12. This is a rendering limit, **not server pagination**: the existing public Supabase request still loads the full website content JSON. A substantially larger catalogue may need separate property rows and server-side queries later.

## Apply the incremental patch

Use the existing JSA Git checkout. The patch was prepared against:

`e3b1852f1169fe33d4bd13b8447046db33700334`

Place `JSA-property-search.patch` beside the checkout, then run inside the checkout:

```sh
git remote get-url origin
git status --short
git rev-parse HEAD
git apply --check ../JSA-property-search.patch
git apply ../JSA-property-search.patch
```

Confirm the remote identifies **ranaasad-dev/JSA**, using HTTPS or SSH, and status is clean before applying. Save existing local work first. If the applicability check fails, stop and reconcile the patch with that checkout; do not force it or replace the whole project.

These commands only modify local files. Review and test before using your existing commit/push deployment workflow. No full ZIP replacement is needed.

## Check the update

```sh
node --test tests/property-search.test.cjs
```

Preview the gallery and check both languages, combined filters, empty results, both availability statuses, sorting, and the enlarged poster's WhatsApp link. Admin save/upload verification requires your own authenticated admin session.
