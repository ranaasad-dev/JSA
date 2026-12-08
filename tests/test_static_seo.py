"""Static sharing metadata checks. Writes only temporary fixture directories.

Run from the project root: py -m unittest discover -s tests -p test_static_seo.py -v
"""
import importlib.util
import json
from html.parser import HTMLParser
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from urllib.parse import unquote, urlsplit
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]


def load_script(name):
    spec = importlib.util.spec_from_file_location(name.replace('-', '_'), ROOT / name)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


SEO = load_script('apply-seo.py')
SHARING = load_script('configure-sharing.py')


class Tags(HTMLParser):
    def __init__(self, source):
        super().__init__(convert_charrefs=True)
        self.tags = []
        self.title = []
        self.in_title = False
        self.feed(source)

    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, dict(attrs)))
        if tag == 'title':
            self.in_title = True

    def handle_endtag(self, tag):
        if tag == 'title':
            self.in_title = False

    def handle_data(self, value):
        if self.in_title:
            self.title.append(value)

    def meta(self, attribute, key):
        return [attrs.get('content') for tag, attrs in self.tags
                if tag == 'meta' and attrs.get(attribute) == key]

    def canonicals(self):
        return [attrs.get('href') for tag, attrs in self.tags
                if tag == 'link' and attrs.get('rel') == 'canonical']


class StaticSeoTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix='jsa-seo-test-')
        self.addCleanup(self.temporary.cleanup)
        self.folder = Path(self.temporary.name)
        for filename, _, _ in SEO.PAGES:
            (self.folder / filename).write_text(
                '<!doctype html><html><head><title>Previous brand</title>'
                '<meta name="description" content="Previous description">'
                '<meta property="og:image" content="https://old.example/old.jpg">'
                '<meta name="twitter:image" content="https://old.example/old.jpg">'
                '<link rel="canonical" href="https://old.example/">'
                '</head><body><h1>Existing page / موجودہ صفحہ</h1>'
                '<script src="assets/js/app.js?v=1"></script></body></html>',
                encoding='utf-8')
        self.config = {
            'title': {'en': 'Joyia Estate Advisor', 'ur': 'جوئیہ اسٹیٹ ایڈوائزر'},
            'description': {'en': 'Property details & enquiries', 'ur': 'پراپرٹی کی تفصیل'},
            'shareImage': 'assets/images/share-preview.jpg',
        }

    def tags(self, filename='index.html'):
        return Tags((self.folder / filename).read_text(encoding='utf-8'))

    def sitemap(self):
        xml = ET.parse(self.folder / 'sitemap.xml')
        return [node.text for node in xml.findall('{*}url/{*}loc')]

    def test_six_public_pages_have_complete_unique_sharing_tags(self):
        changed = SEO.apply(self.folder, self.config, 'https://example.test')
        self.assertEqual(len(changed), 8)
        self.assertIn('advertisements.html', changed)
        for filename, label, _ in SEO.PAGES:
            with self.subTest(page=filename):
                tags = self.tags(filename)
                title = (label + ' | ' if label else '') + self.config['title']['en']
                canonical = 'https://example.test/' + ('' if filename == 'index.html' else filename)
                self.assertEqual(''.join(tags.title), title)
                self.assertEqual(tags.canonicals(), [canonical])
                for attribute, key, value in [
                    ('name', 'description', self.config['description']['en']),
                    ('property', 'og:title', title),
                    ('property', 'og:description', self.config['description']['en']),
                    ('property', 'og:url', canonical),
                    ('property', 'og:site_name', self.config['title']['en']),
                    ('property', 'og:type', 'website'),
                    ('name', 'twitter:card', 'summary_large_image'),
                    ('name', 'twitter:title', title),
                    ('name', 'twitter:description', self.config['description']['en']),
                    ('property', 'og:image', 'https://example.test/assets/images/share-preview.jpg'),
                    ('name', 'twitter:image', 'https://example.test/assets/images/share-preview.jpg'),
                ]:
                    self.assertEqual(tags.meta(attribute, key), [value])
                text = (self.folder / filename).read_text(encoding='utf-8')
                self.assertIn('<h1>Existing page / موجودہ صفحہ</h1>', text)
                self.assertIn('<script src="assets/js/app.js?v=1"></script>', text)
        self.assertEqual(len(self.sitemap()), 6)
        self.assertIn('Disallow: /admin/\n', (self.folder / 'robots.txt').read_text())

    def test_github_project_base_and_root_relative_images(self):
        SEO.apply(self.folder, self.config, 'https://example.github.io/JSA')
        self.assertEqual(self.tags('gallery.html').canonicals(), ['https://example.github.io/JSA/gallery.html'])
        self.assertEqual(self.tags().meta('property', 'og:image'), ['https://example.github.io/JSA/assets/images/share-preview.jpg'])
        self.assertIn('Disallow: /JSA/admin/\n', (self.folder / 'robots.txt').read_text())
        self.assertIn('Sitemap: https://example.github.io/JSA/sitemap.xml\n', (self.folder / 'robots.txt').read_text())
        self.config['shareImage'] = '/media/poster.webp'
        SEO.apply(self.folder, self.config, 'https://example.github.io/JSA/')
        self.assertEqual(self.tags().meta('property', 'og:image'), ['https://example.github.io/media/poster.webp'])

    def test_metadata_escapes_markup_and_preserves_unicode_and_signed_image_urls(self):
        title = 'جوئیہ & "Estate" </title><script>alert(1)</script>'
        description = "Details > price < budget & owner's \"choice\""
        image = 'https://images.example.test/p.webp?width=1200&signature=abc'
        SEO.apply(self.folder, {'title': title, 'description': description, 'shareImage': image}, 'https://example.test/JSA/')
        tags = self.tags()
        self.assertEqual(''.join(tags.title), title)
        self.assertEqual(tags.meta('property', 'og:title'), [title])
        self.assertEqual(tags.meta('name', 'description'), [description])
        self.assertEqual(tags.meta('property', 'og:image'), [image])
        self.assertEqual(sum(tag == 'script' for tag, _ in tags.tags), 1)
        raw = (self.folder / 'index.html').read_text(encoding='utf-8')
        self.assertIn('&lt;/title&gt;&lt;script&gt;', raw)
        self.assertIn('width=1200&amp;signature=abc', raw)

    def test_full_content_or_wrapped_record_respects_disabled_pages(self):
        content = {'seo': self.config, 'featureControls': {'pageAdvertisements': False, 'pageOffice': False}}
        SEO.apply(self.folder, {'content': content}, 'https://example.test/JSA/')
        self.assertEqual(len(self.sitemap()), 4)
        self.assertNotIn('https://example.test/JSA/advertisements.html', self.sitemap())
        self.assertEqual(self.tags('advertisements.html').meta('property', 'og:type'), ['website'])
        content['featureControls']['siteEnabled'] = False
        SEO.apply(self.folder, content, 'https://example.test/JSA/')
        self.assertEqual(self.sitemap(), [])

    def test_clearing_share_image_removes_stale_tags_and_legacy_fallback(self):
        config = {'seo': {**self.config, 'shareImage': ''}, 'shareImage': 'https://old.example/legacy.jpg'}
        SEO.apply(self.folder, config, 'https://example.test/')
        for filename, _, _ in SEO.PAGES:
            self.assertEqual(self.tags(filename).meta('property', 'og:image'), [])
            self.assertEqual(self.tags(filename).meta('name', 'twitter:image'), [])

    def test_existing_metadata_quote_order_case_and_duplicates_are_normalized(self):
        (self.folder / 'index.html').write_text(
            "<HTML><HEAD><META CONTENT='old > older' NAME='description'>"
            "<meta name='description' content='second'><meta data-property='og:image' content='untouched'>"
            "<link href='https://old.example/' rel='canonical'></HEAD><BODY>Keep</BODY></HTML>", encoding='utf-8')
        SEO.apply(self.folder, self.config, 'https://example.test/')
        tags = self.tags()
        self.assertEqual(tags.meta('name', 'description'), [self.config['description']['en']])
        self.assertEqual(''.join(tags.title), self.config['title']['en'])
        self.assertEqual(tags.canonicals(), ['https://example.test/'])
        self.assertIn(('meta', {'data-property': 'og:image', 'content': 'untouched'}), tags.tags)

    def test_repeated_apply_is_idempotent(self):
        SEO.apply(self.folder, self.config, 'https://example.test/JSA/')
        before = {file.name: file.read_bytes() for file in self.folder.iterdir()}
        SEO.apply(self.folder, self.config, 'https://example.test/JSA/')
        self.assertEqual(before, {file.name: file.read_bytes() for file in self.folder.iterdir()})

    def test_invalid_base_urls_fail_before_files_change(self):
        invalid = ['http://example.test/', 'https://name:password@example.test/',
                   'https://bad host.test/', 'https://example.test/JSA/?preview=1',
                   'https://example.test/JSA/#top', 'https://example.test:wrong/',
                   'https://example.test/\nJSA/', 'javascript:alert(1)']
        before = (self.folder / 'index.html').read_bytes()
        for base in invalid:
            with self.subTest(base=base):
                with self.assertRaises(ValueError):
                    SEO.apply(self.folder, self.config, base)
                self.assertEqual((self.folder / 'index.html').read_bytes(), before)
                self.assertFalse((self.folder / 'sitemap.xml').exists())

    def test_invalid_image_urls_fail_before_files_change(self):
        before = (self.folder / 'index.html').read_bytes()
        for image in ['http://images.test/a.jpg', 'javascript:alert(1)', 'https://images.test/ bad.jpg']:
            with self.subTest(image=image):
                with self.assertRaises(ValueError):
                    SEO.apply(self.folder, {**self.config, 'shareImage': image}, 'https://example.test/')
                self.assertEqual((self.folder / 'index.html').read_bytes(), before)

    def test_urdu_fallback_and_windows_bom_json_work_through_cli(self):
        export = self.folder / 'jsa-seo.json'
        export.write_text(json.dumps({'title': {'ur': 'جوئیہ اسٹیٹ'}, 'description': {'ur': 'تفصیل'}, 'shareImage': ''}), encoding='utf-8-sig')
        result = subprocess.run([sys.executable, str(ROOT / 'apply-seo.py'), str(export), str(self.folder), '--base-url', 'https://example.test/JSA/'], capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(''.join(self.tags().title), 'جوئیہ اسٹیٹ')
        self.assertEqual(self.tags().meta('name', 'description'), ['تفصیل'])

    def test_configure_reader_accepts_reordered_attributes_quotes_and_no_title(self):
        config = SHARING.current_metadata("<HEAD><META content='Estate &amp; Land' property='og:site_name'><meta content='Local &amp; trusted' name='description'><meta content='https://images.test/a.jpg?x=1&amp;y=2' property='og:image'></HEAD>")
        self.assertEqual(config, {'title': 'Estate & Land', 'description': 'Local & trusted', 'shareImage': 'https://images.test/a.jpg?x=1&y=2'})
        self.assertEqual(SHARING.current_metadata('<title>Estate &amp; Land</title>')['title'], 'Estate & Land')

    def test_configure_cli_preserves_image_and_can_explicitly_clear_it(self):
        for script in ['apply-seo.py', 'configure-sharing.py']:
            shutil.copy2(ROOT / script, self.folder / script)
        result = subprocess.run([sys.executable, str(self.folder / 'configure-sharing.py'), 'https://example.test/JSA/'], capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(self.tags().meta('property', 'og:image'), ['https://old.example/old.jpg'])
        self.assertEqual(self.tags('advertisements.html').canonicals(), ['https://example.test/JSA/advertisements.html'])
        result = subprocess.run([sys.executable, str(self.folder / 'configure-sharing.py'), 'https://example.test/JSA/', '--image', ''], capture_output=True, text=True)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(self.tags().meta('property', 'og:image'), [])

    def test_all_repository_local_script_and_stylesheet_references_resolve(self):
        broken = []
        pages = list(ROOT.glob('*.html')) + list((ROOT / 'admin').glob('*.html')) + list((ROOT / 'ajtech-card').glob('*.html'))
        for file in pages:
            tags = Tags(file.read_text(encoding='utf-8-sig'))
            for tag, attrs in tags.tags:
                ref = attrs.get('src') if tag == 'script' else attrs.get('href') if tag == 'link' and 'stylesheet' in attrs.get('rel', '').split() else None
                if not ref:
                    continue
                url = urlsplit(ref)
                if url.scheme or url.netloc or not url.path:
                    continue
                relative = unquote(url.path)
                target = (ROOT / relative.lstrip('/')).resolve() if relative.startswith('/') else (file.parent / relative).resolve()
                if not target.is_file():
                    broken.append(str(file.relative_to(ROOT)) + ': ' + ref)
        self.assertEqual(broken, [], '\n'.join(broken))


if __name__ == '__main__':
    unittest.main()
