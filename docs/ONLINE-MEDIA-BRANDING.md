# Shared online logo and lighter image loading

The business logo has one published source: `jsa_content.content.logo` in the
existing Supabase project. Public navigation, the homepage logo, admin login,
the admin dashboard, password recovery, 404 page and their browser tab icons
use that same field. The developer card retains its separate branding.

## Admin workflow

1. Open **Brand & owner**.
2. Upload the **Business logo**, or update its existing online URL.
3. Review the field preview, then select **Publish changes**.

The header always shows the published logo. Editing a draft never changes the
header. After a successful publish it adopts the snapshot actually saved,
even if the editor already contains later unsaved edits. Signing out rechecks
the published logo. Other open tabs fetch current content when reloaded;
continuously open tabs are not realtime subscriptions.

Public pages reuse their existing current-content request. Login, recovery and
404 fetch only the published logo projection, without an admin session. Failed
or blank logo reads leave the image blank instead of showing the old asset.
Generation guards prevent older responses or image-load events winning a race.

## Existing repository pictures

Having a picture in `assets/images` does not automatically download it for every
visitor. The browser requests images used by the current page. Repository images
are already served online by the host; they do not depend on the owner's PC.

To make currently used JPG/PNG/WebP repository images manageable in Supabase:

1. Open **Image library**.
2. Select **Prepare online copies**.
3. Review the resulting editor values, then **Publish changes**.

Only currently referenced image fields are copied, not every file in the folder.
Shared files are copied once. Failed copies retain their existing links. After
uploads, the current editor is rescanned, so changed/deleted/reordered fields
are not overwritten by the earlier snapshot. This operation does not delete
repository files, migrate audio, automatically publish, or use a new database.
Unused uploads can be reviewed through the existing image-library controls.

## Upload sizes

| Role | Maximum longest edge |
| --- | ---: |
| Logo | 512 px |
| Small memorial menu icon | 160 px |
| Owner/memorial/developer portrait | 1200 px |
| Banner, photos and posters | 2000 px |

Aspect ratio and transparency are preserved. Images are never enlarged. The
existing poster quality setting of 0.88 is retained; text accuracy still needs
visual review after upload. Efficient originals are kept if re-encoding offers
no useful saving. Source files are limited to 20 MiB, decoded images to 32 MP,
and upload output to 5 MiB. New UUID paths avoid overwriting cached old URLs.

The closed memorial/owner dialogs do not receive image sources until opened.
Admin previews are lazy-loaded. Existing public gallery pagination and lazy
loading remain in place. Actual speed still depends on database/network latency
and the images a page displays; no unmeasured speed score is claimed.

## Verification

`node --test tests/*.test.cjs`: 74 tests passed at preparation time. Tests cover
current-content loading, property search, shared branding races/failures, current
field migration and mocked image preparation. JavaScript syntax checks passed.
The existing live API accepted the small logo projection in a read-only check.
No production content, storage objects or authentication settings were changed.
A full visual browser check remains to be performed after deployment.

References:
- https://developer.mozilla.org/en-US/docs/Web/API/HTMLImageElement/loading
- https://supabase.com/docs/guides/storage/uploads/standard-uploads
- https://supabase.com/docs/reference/javascript/select
