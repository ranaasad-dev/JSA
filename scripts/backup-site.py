"""Download the current public content and referenced images into a verified JSA ZIP.
Uses public configuration already in this repository, not an admin password.
Run from Windows CMD: py scripts\backup-site.py
For an editor JSON backup: py scripts\backup-site.py --content JSA-content.json
This does not back up private feedback, enquiries, reports, drafts or Firebase counters.
"""
from __future__ import annotations
import argparse, hashlib, json, os, re, sys, tempfile, zipfile
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import quote, unquote, urljoin, urlsplit
from urllib.request import Request, build_opener, HTTPRedirectHandler

ROOT = Path(__file__).resolve().parent.parent
MAX_IMAGE = 5 * 1024 * 1024
MAX_MANIFEST = 5 * 1024 * 1024
MAX_ARCHIVE = 1024 * 1024 * 1024

def collect(content):
    found, seen = [], set()
    def add(src):
        if isinstance(src, str) and src and src not in seen:
            seen.add(src)
            found.append(src)
    for key in ('logo', 'portrait', 'poster', 'heroImage', 'shareImage'):
        add(content.get(key))
    add(content.get('seo', {}).get('shareImage'))
    for key in ('image', 'icon'):
        add(content.get('remembrance', {}).get(key))
    add(content.get('developer', {}).get('card', {}).get('image'))
    for photo in content.get('office', {}).get('photos', []):
        add(photo.get('image'))
    for posts in (content.get('gallery', []), content.get('advertisements', []), content.get('profileGallery', {}).get('posts', [])):
        for post in posts:
            add(post.get('src'))
            for photo in post.get('photos', []):
                if isinstance(photo, str):
                    add(photo)
                elif isinstance(photo, dict):
                    add(photo.get('src'))
                    add(photo.get('thumbnail'))
    return found

def raster_extension(mime, data):
    """Match the browser restore's raster signatures, not just an HTTP MIME claim."""
    signatures = {
        'image/jpeg': ('jpg', data.startswith(b'\xff\xd8\xff')),
        'image/png': ('png', data.startswith(b'\x89PNG\r\n\x1a\n')),
        'image/webp': ('webp', len(data) >= 12 and data[:4] == b'RIFF' and data[8:12] == b'WEBP'),
    }
    extension, matches = signatures.get(mime, ('', False))
    if not matches:
        raise ValueError('Image bytes do not match the declared JPG, PNG or WebP format.')
    return extension

def manifest_bytes(manifest):
    data = json.dumps(manifest, ensure_ascii=False, indent=2).encode('utf-8')
    if len(data) > MAX_MANIFEST:
        raise ValueError('The content manifest exceeds the 5 MB browser restore limit.')
    return data

def image_url(source, site, allowed):
    if re.search(r'[\\\x00-\x20\x7f]', source):
        raise ValueError('Unsupported image path: ' + source)
    if source.startswith('assets/images/'):
        parts = [unquote(part, errors='strict') for part in source[len('assets/images/'):].split('/')]
        if (len(source) > 4096 or '?' in source or '#' in source or not parts
                or any(part in ('', '.', '..') or not re.fullmatch(r'[a-zA-Z0-9_. -]+', part) for part in parts)
                or not re.search(r'\.(jpe?g|png|webp)$', parts[-1], re.I)):
            raise ValueError('Unsupported image path: ' + source)
        url = urljoin(site.rstrip('/') + '/', 'assets/images/' + '/'.join(quote(part, safe='-_.') for part in parts))
    else:
        parsed = urlsplit(source)
        if parsed.scheme != 'https' or not parsed.hostname or parsed.username or parsed.password or parsed.fragment:
            raise ValueError('Unsupported image path: ' + source)
        url = source
    if urlsplit(url).netloc not in allowed:
        raise ValueError('Image host needs --allow-image-host: ' + urlsplit(url).netloc)
    return url

class LimitedRedirect(HTTPRedirectHandler):
    def __init__(self, allowed): self.allowed = allowed
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        if urlsplit(newurl).scheme != 'https' or urlsplit(newurl).netloc not in self.allowed:
            raise ValueError('Image redirects to an unapproved host: ' + newurl)
        return super().redirect_request(req, fp, code, msg, headers, newurl)

def run(argv=None):
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--content', type=Path)
    p.add_argument('--site', default='https://jsa-properties.netlify.app/')
    p.add_argument('--out', type=Path)
    p.add_argument('--allow-image-host', action='append', default=[], help='Additional trusted HTTPS image host, if used in your content')
    args = p.parse_args(argv)
    if urlsplit(args.site).scheme != 'https': raise ValueError('Use your public HTTPS website URL.')
    config = (ROOT / 'assets/js/supabase-config.js').read_text(encoding='utf-8')
    api = re.search(r"url:\s*'([^']+)'", config).group(1)
    key = re.search(r"key:\s*'([^']+)'", config).group(1)
    allowed = {urlsplit(api).netloc, urlsplit(args.site).netloc, *args.allow_image_host}
    opener = build_opener(LimitedRedirect(allowed))
    if args.content:
        raw = json.loads(args.content.read_text(encoding='utf-8-sig'))
        content = raw.get('content', raw)
    else:
        request = Request(api + '/rest/v1/jsa_content?id=eq.website&select=content', headers={'apikey': key, 'Cache-Control': 'no-cache'})
        with opener.open(request, timeout=30) as response:
            raw = json.loads(response.read(8 * 1024 * 1024))
        if not isinstance(raw, list) or len(raw) != 1: raise ValueError('Published content could not be read.')
        content = raw[0]['content']
    if not isinstance(content, dict) or not isinstance(content.get('gallery', []), list): raise ValueError('Invalid content backup.')
    refs = collect(content)
    if len(refs) > 2000: raise ValueError('Too many images for one JSA archive.')
    output = args.out or Path('JSA-content-images-' + datetime.now(timezone.utc).strftime('%Y-%m-%d') + '.zip')
    if output.exists() or output.is_symlink(): raise ValueError('Output already exists. Choose another filename with --out.')
    # Resolve the parent only, so a racing output symlink is never followed.
    output = output.parent.resolve() / output.name; output.parent.mkdir(parents=True, exist_ok=True)
    manifest = {'format':'jsa-content-images','version':1,'createdAt':datetime.now(timezone.utc).isoformat(),'content':content,'images':[]}
    manifest_bytes(manifest)  # Fail before downloading if content alone cannot be restored.
    with tempfile.TemporaryDirectory(prefix='jsa-backup-', dir=output.parent) as tmp:
        temp = Path(tmp) / 'archive.zip'
        with zipfile.ZipFile(temp, 'w', compression=zipfile.ZIP_STORED, allowZip64=False) as z:
            total = 0
            for index, source in enumerate(refs, 1):
                url = image_url(source, args.site, allowed)
                with opener.open(Request(url, headers={'Cache-Control':'no-cache'}), timeout=30) as response:
                    mime = response.headers.get_content_type(); data = response.read(MAX_IMAGE+1)
                if not data or len(data)>MAX_IMAGE: raise ValueError('Unsupported or oversized image: '+source)
                ext = raster_extension(mime, data)
                total += len(data)
                if total > MAX_ARCHIVE-10*1024*1024: raise ValueError('The archive would exceed the 1 GB restore limit.')
                path = f'images/{index:05d}.{ext}'
                z.writestr(path, data)
                manifest['images'].append({'source':source,'path':path,'type':mime,'size':len(data),'sha256':hashlib.sha256(data).hexdigest()})
                print(f'Saved image {index}/{len(refs)}')
            z.writestr('manifest.json', manifest_bytes(manifest))
        if temp.stat().st_size > MAX_ARCHIVE:
            raise ValueError('The archive would exceed the 1 GB restore limit.')
        # Same-volume hard-link publication is atomic and never replaces a file
        # created after the initial exists() check. The temporary link is cleaned
        # by TemporaryDirectory; the completed destination remains intact.
        try:
            os.link(temp, output)
        except FileExistsError:
            raise ValueError('Output already exists. Choose another filename with --out.') from None
    print('Archive ready:', output)
    print('Restore it from Admin > Backup & restore > Content + image archive. Review before Publish.')

if __name__ == '__main__':
    try: run()
    except Exception as error:
        print('Backup stopped:', error, file=sys.stderr)
        sys.exit(1)
