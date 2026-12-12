from html.parser import HTMLParser
from pathlib import Path
import struct
import unittest

class Tags(HTMLParser):
    def __init__(self):
        super().__init__(); self.meta={};self.links={}
    def handle_starttag(self,tag,attrs):
        attrs=dict(attrs)
        if tag=='meta':self.meta[attrs.get('property',attrs.get('name'))]=attrs.get('content')
        if tag=='link':self.links[attrs.get('rel')]=attrs.get('href')

class LaunchMetadataTests(unittest.TestCase):
    def test_social_card_and_canonical_describe_current_product(self):
        tags=Tags();tags.feed(Path('index.html').read_text(encoding='utf-8'))
        self.assertEqual(tags.links.get('canonical'),'https://algoframe.yasiru.dev/')
        self.assertIn('graphs',tags.meta['description'].lower())
        self.assertEqual(tags.meta['og:image'],'https://algoframe.yasiru.dev/social-preview.png')
        data=Path('public/social-preview.png').read_bytes()
        self.assertEqual(data[:8],b'\x89PNG\r\n\x1a\n')
        self.assertEqual(struct.unpack('>II',data[16:24]),(1200,630))
