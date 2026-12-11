/* Public browser configuration. Never put a service-role key or password here. */
// The sharing Edge Function reads this same public configuration; there is no
// separate secret or backend project to configure for link previews.
((root) => { root.JSA_CONFIG = Object.freeze({
  url: 'https://wjykyirtfshgyxorguvy.supabase.co',
  key: 'sb_publishable_T0yqCHcBm8pub3DWsBW_GA_QX8qGgtt',
  adminId: 'ab917e3a-1d14-42c1-bcc2-2cd20e481900',
  bucket: 'jsa-images'
}); })(typeof window !== 'undefined' ? window : globalThis);
