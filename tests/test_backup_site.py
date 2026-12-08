"""Standard-library regression tests. All HTTP responses are mocked; no live fetch."""
import base64
import contextlib
import hashlib
import importlib.util
import io
import json
import os
import tempfile
import unittest
import zipfile
from email.message import Message
from pathlib import Path
from unittest.mock import patch
from urllib.request import Request

SPEC = importlib.util.spec_from_file_location('backup_site', Path(__file__).parents[1] / 'scripts' / 'backup-site.py')
backup = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(backup)
PNG = base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aL1sAAAAASUVORK5CYII=')
SITE = 'https://site.example/'
API = 'https://project.supabase.test'


class Response:
    def __init__(self, body, mime='image/png'):
        self.body = body
        self.headers = Message()
        self.headers['Content-Type'] = mime
    def __enter__(self): return self
    def __exit__(self, *_): return False
    def read(self, limit=-1): return self.body[:limit] if limit >= 0 else self.body


class Opener:
    def __init__(self, responses):
        self.responses = responses
        self.requests = []
    def open(self, request, timeout):
        self.requests.append(request)
        if request.full_url not in self.responses:
            raise AssertionError('Unexpected network request: ' + request.full_url)
        result = self.responses[request.full_url]
        if isinstance(result, Exception): raise result
        return result


class BackupTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        config = self.root / 'assets/js/supabase-config.js'
        config.parent.mkdir(parents=True)
        config.write_text("window.JSA_CONFIG={url:'" + API + "',key:'public-test-key'}", encoding='utf-8')
        self.output = self.root / 'backup.zip'

    def run_backup(self, content, responses=None, extra=(), published=False):
        responses = responses or {}
        args = ['--site', SITE, '--out', str(self.output), *extra]
        if published:
            responses[API + '/rest/v1/jsa_content?id=eq.website&select=content'] = Response(json.dumps([{'content': content}]).encode(), 'application/json')
        else:
            source = self.root / 'content.json'
            source.write_text(json.dumps({'version': 1, 'content': content}), encoding='utf-8')
            args += ['--content', str(source)]
        self.opener = Opener(responses)
        with patch.object(backup, 'ROOT', self.root), patch.object(backup, 'build_opener', return_value=self.opener), contextlib.redirect_stdout(io.StringIO()):
            backup.run(args)

    def assert_no_partial(self):
        self.assertFalse(self.output.exists())
        self.assertEqual(list(self.root.glob('jsa-backup-*')), [])

    def test_all_supported_reference_fields_and_duplicates(self):
        values = ['assets/images/' + str(i) + '.png' for i in range(16)]
        c = {'logo': values[0], 'portrait': values[1], 'poster': values[2], 'heroImage': values[3], 'shareImage': values[4],
             'seo': {'shareImage': values[5]}, 'remembrance': {'image': values[6], 'icon': values[7], 'tracks': [{'src': 'assets/audio/a.mp3'}]},
             'developer': {'card': {'image': values[8]}}, 'office': {'photos': [{'image': values[9]}]},
             'gallery': [{'src': values[10], 'photos': [values[0], {'src': values[11], 'thumbnail': values[12]}]}],
             'advertisements': [{'photos': [{'src': values[13], 'thumbnail': values[12]}]}],
             'profileGallery': {'posts': [{'src': values[14], 'photos': [values[15], values[0]]}]},
             'unknown': {'image': 'should-not-be-collected'}, 'services': [{'icon': 'house'}]}
        before = json.dumps(c)
        self.assertEqual(backup.collect(c), values)
        self.assertEqual(json.dumps(c), before)

    def test_archive_manifest_hashes_and_deduped_downloads(self):
        local, remote = 'assets/images/a.png', API + '/storage/v1/object/public/images/b.png'
        content = {'gallery': [{'photos': [local, {'src': remote, 'thumbnail': local}]}], 'logo': local}
        self.run_backup(content, {SITE + local: Response(PNG), remote: Response(PNG)})
        self.assertEqual(len(self.opener.requests), 2)
        with zipfile.ZipFile(self.output) as z:
            manifest = json.loads(z.read('manifest.json'))
            self.assertEqual(manifest['content'], content)
            self.assertEqual(manifest['format'], 'jsa-content-images')
            self.assertEqual(manifest['version'], 1)
            self.assertEqual(len(z.namelist()), 3)
            self.assertLessEqual(len(z.read('manifest.json')), backup.MAX_MANIFEST)
            for item in manifest['images']:
                data = z.read(item['path'])
                self.assertEqual(data, PNG)
                self.assertEqual(item['size'], len(PNG))
                self.assertEqual(item['sha256'], hashlib.sha256(PNG).hexdigest())
                self.assertEqual(item['type'], 'image/png')
                self.assertEqual(z.getinfo(item['path']).compress_type, zipfile.ZIP_STORED)

    def test_public_content_fetch_uses_existing_public_configuration(self):
        self.run_backup({'gallery': []}, published=True)
        self.assertEqual(self.opener.requests[0].get_header('Apikey'), 'public-test-key')
        self.assertEqual(len(self.opener.requests), 1)
        self.assertTrue(self.output.exists())

    def test_failed_second_download_leaves_no_archive_or_temp_files(self):
        with self.assertRaisesRegex(OSError, 'offline'):
            self.run_backup({'gallery': [{'photos': ['assets/images/a.png', 'assets/images/b.png']}]},
                            {SITE + 'assets/images/a.png': Response(PNG), SITE + 'assets/images/b.png': OSError('offline')})
        self.assert_no_partial()

    def test_existing_destination_is_never_replaced(self):
        self.output.write_bytes(b'keep this backup')
        with self.assertRaisesRegex(ValueError, 'already exists'):
            self.run_backup({'gallery': []})
        self.assertEqual(self.output.read_bytes(), b'keep this backup')

    def test_destination_created_during_work_is_never_clobbered(self):
        original_link = os.link
        def racing_link(source, destination):
            Path(destination).write_bytes(b'another process owns this file')
            return original_link(source, destination)
        with patch.object(backup.os, 'link', side_effect=racing_link), self.assertRaisesRegex(ValueError, 'already exists'):
            self.run_backup({'gallery': []})
        self.assertEqual(self.output.read_bytes(), b'another process owns this file')
        self.assertEqual(list(self.root.glob('jsa-backup-*')), [])

    def test_mime_and_raster_bytes_must_match(self):
        for data, mime in [(b'<html>error</html>', 'image/png'), (PNG, 'image/jpeg'), (PNG, 'text/html')]:
            with self.subTest(mime=mime), self.assertRaisesRegex(ValueError, 'format'):
                self.run_backup({'gallery': [], 'logo': 'assets/images/a.png'}, {SITE + 'assets/images/a.png': Response(data, mime)})
            self.assert_no_partial()
        self.assertEqual(backup.raster_extension('image/jpeg', b'\xff\xd8\xffrest'), 'jpg')
        self.assertEqual(backup.raster_extension('image/webp', b'RIFF0000WEBPrest'), 'webp')

    def test_image_and_archive_byte_limits(self):
        for limit in [('MAX_IMAGE', 8), ('MAX_ARCHIVE', 10 * 1024 * 1024 + len(PNG) - 1)]:
            with self.subTest(limit=limit[0]), patch.object(backup, *limit), self.assertRaises(ValueError):
                self.run_backup({'gallery': [], 'logo': 'assets/images/a.png'}, {SITE + 'assets/images/a.png': Response(PNG)})
            self.assert_no_partial()

    def test_manifest_limit_counts_utf8_bytes_before_download(self):
        with patch.object(backup, 'MAX_MANIFEST', 500), self.assertRaisesRegex(ValueError, 'manifest'):
            self.run_backup({'gallery': [], 'description': 'اردو' * 200})
        self.assertEqual(len(self.opener.requests), 0)
        self.assert_no_partial()

    def test_final_manifest_includes_image_index_in_size_limit(self):
        with patch.object(backup, 'MAX_MANIFEST', 400), self.assertRaisesRegex(ValueError, 'manifest'):
            self.run_backup({'gallery': [], 'logo': 'assets/images/a.png'}, {SITE + 'assets/images/a.png': Response(PNG)})
        self.assertEqual(len(self.opener.requests), 1)
        self.assert_no_partial()

    def test_host_allowlist_and_redirect_guards(self):
        other = 'https://other.example/a.png'
        with self.assertRaisesRegex(ValueError, 'allow-image-host'):
            self.run_backup({'gallery': [], 'logo': other})
        self.assertEqual(len(self.opener.requests), 0)
        self.run_backup({'gallery': [], 'logo': other}, {other: Response(PNG)}, ['--allow-image-host', 'other.example'])
        handler = backup.LimitedRedirect({'site.example'})
        for destination in ['http://site.example/a.png', 'https://untrusted.example/a.png']:
            with self.subTest(destination=destination), self.assertRaisesRegex(ValueError, 'unapproved host'):
                handler.redirect_request(Request(SITE), None, 302, 'redirect', {}, destination)

    def test_unsafe_relative_and_remote_image_paths_rejected(self):
        for source in ['assets/images/../private.png', 'assets/images/%2e%2e/private.png',
                       'assets/images/%252e%252e/private.png', 'assets/images/a.svg', 'assets/images/a.png?x=1',
                       'https://site.example/a.png#fragment', 'http://site.example/a.png', 'https://user@site.example/a.png']:
            with self.subTest(source=source), self.assertRaises(ValueError):
                backup.image_url(source, SITE, {'site.example'})
        self.assertEqual(backup.image_url('assets/images/my%20poster.png', SITE, {'site.example'}), SITE + 'assets/images/my%20poster.png')


if __name__ == '__main__':
    unittest.main()
