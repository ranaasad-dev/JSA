"""Set the deployed HTTPS base URL for all public pages without resetting the share image.
Windows CMD: py configure-sharing.py https://jsa-properties.netlify.app/
Optional: --image https://your-public-image-url/poster.webp
"""
import argparse, importlib.util
from html.parser import HTMLParser
from pathlib import Path
root=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('jsa_seo',root/'apply-seo.py');seo=importlib.util.module_from_spec(spec);spec.loader.exec_module(seo)
def current_metadata(source):
    class Metadata(HTMLParser):
        def __init__(self):
            super().__init__(convert_charrefs=True);self.meta={};self.title=[];self.in_title=False
        def handle_starttag(self,tag,attrs):
            attrs=dict(attrs)
            if tag=='meta':
                key=attrs.get('name') or attrs.get('property')
                if key:self.meta[key.lower()]=attrs.get('content') or ''
            elif tag=='title':self.in_title=True
        def handle_endtag(self,tag):
            if tag=='title':self.in_title=False
        def handle_data(self,data):
            if self.in_title:self.title.append(data)
    parser=Metadata();parser.feed(source)
    return {'title':parser.meta.get('og:site_name') or ''.join(parser.title).strip() or 'Joyia Estate Advisor','description':parser.meta.get('description',''),'shareImage':parser.meta.get('og:image','')}

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('base_url');p.add_argument('--image');args=p.parse_args()
    source=(root/'index.html').read_text(encoding='utf-8')
    config=current_metadata(source)
    if args.image is not None:config['shareImage']=args.image
    for name in seo.apply(root,config,args.base_url): print('Updated',name)
if __name__=='__main__':main()
