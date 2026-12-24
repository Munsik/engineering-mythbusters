"""Every page needs a title, a description and an image for shared links."""
import re
import unittest
from pathlib import Path

DOCS = Path(__file__).resolve().parents[1] / 'docs'
SITE = 'https://munsik.github.io/engineering-mythbusters/'


class SharedLinks(unittest.TestCase):
    def test_preview_tags(self):
        pages = [*DOCS.glob('*.html'), *DOCS.glob('*/index.html')]
        self.assertGreaterEqual(len(pages), 8)
        for page in pages:
            with self.subTest(page=page.relative_to(DOCS).as_posix()):
                html = page.read_text(encoding='utf-8')
                tags = dict(re.findall(r'<meta\s+property="(og:[a-z:]+)"\s+content="([^"]+)"', html))
                for name in ('og:title', 'og:description', 'og:image'):
                    self.assertTrue(tags.get(name), name)
                self.assertTrue(tags['og:image'].startswith(SITE))
                self.assertTrue((DOCS / tags['og:image'].removeprefix(SITE)).is_file())


if __name__ == '__main__':
    unittest.main()
