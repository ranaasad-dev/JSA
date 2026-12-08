"""Refresh static metadata for every public page from an admin SEO/content export.
Windows CMD: py apply-seo.py jsa-seo.json . --base-url https://jsa-properties.netlify.app/
These static tags are read by sharing crawlers. Commit/push the changed files.
"""
from __future__ import annotations
import argparse, html, json, re
from pathlib import Path
from urllib.parse import urljoin, urlsplit, urlunsplit
from xml.sax.saxutils import escape as xml_escape

PAGES = [('index.html','', 'pageHome'),('gallery.html','Properties','pageProperties'),('advertisements.html','Advertisements','pageAdvertisements'),('owner.html','Owner profile','pageOwner'),('contact.html','Contact','pageContact'),('office.html','Office','pageOffice')]
TAG_BODY = r'''(?:[^"'<>]|"[^"]*"|'[^']*')*'''

def localized(value):
    if isinstance(value,dict): return str(value.get('en') or value.get('ur') or '')
    return str(value or '')

def https_url(value):
    p=urlsplit(value)
    if p.scheme!='https' or not p.hostname or p.username or p.password or any(c.isspace() or ord(c)<32 for c in value):
        raise ValueError('Use a valid public HTTPS URL.')
    p.port  # Reject malformed port numbers before writing any files.
    return value

def base_url(value):
    p=urlsplit(https_url(value))
    if p.query or p.fragment:
        raise ValueError('The website base URL must not contain a query or fragment.')
    return urlunsplit((p.scheme,p.netloc,p.path.rstrip('/')+'/', '', ''))

def append_head(source,tag):
    updated,count=re.subn(r'</head\s*>',lambda _:tag+'\n</head>',source,count=1,flags=re.I)
    if not count: raise ValueError('The HTML page must contain a closing head tag.')
    return updated

def meta_pattern(attribute,key):
    return r'<meta\b(?='+TAG_BODY+r'\s'+re.escape(attribute)+r'\s*=\s*[\"\x27]'+re.escape(key)+r'[\"\x27])'+TAG_BODY+r'>[ \t]*(?:\r?\n)?'

def upsert_meta(source,attribute,key,value):
    tag=f'<meta {attribute}="{html.escape(key,quote=True)}" content="{html.escape(value,quote=True)}">'
    source=re.sub(meta_pattern(attribute,key),'',source,flags=re.I)
    return append_head(source,tag)

def apply(root,raw,base):
    base=base_url(base)
    content=raw.get('content',raw);seo=content.get('seo',content)
    brand=localized(seo.get('title') or content.get('brand') or 'Joyia Estate Advisor')
    description=localized(seo.get('description'))
    image=localized(seo['shareImage'] if 'shareImage' in seo else content.get('shareImage'))
    if image: image=https_url(urljoin(base,image))
    flags=content.get('featureControls',{});sitemap=[];changed=[]
    for filename,label,flag in PAGES:
        p=root/filename
        if not p.exists(): continue
        text=p.read_text(encoding='utf-8-sig');title=(label+' | ' if label else '')+brand
        canonical=urljoin(base,'' if filename=='index.html' else filename)
        text=re.sub(r'<title\b[^>]*>.*?</title\s*>[ \t]*(?:\r?\n)?','',text,flags=re.S|re.I)
        text=append_head(text,'<title>'+html.escape(title)+'</title>')
        for attr,key,val in [('name','description',description),('property','og:title',title),('property','og:description',description),('property','og:type','website'),('property','og:url',canonical),('property','og:site_name',brand),('name','twitter:card','summary_large_image'),('name','twitter:title',title),('name','twitter:description',description)]:
            text=upsert_meta(text,attr,key,val)
        if image:
            text=upsert_meta(text,'property','og:image',image)
            text=upsert_meta(text,'name','twitter:image',image)
        else:
            for attr,key in [('property','og:image'),('name','twitter:image')]:
                text=re.sub(meta_pattern(attr,key),'',text,flags=re.I)
        text=re.sub(r'<link\b(?='+TAG_BODY+r'\srel\s*=\s*[\"\x27]canonical[\"\x27])'+TAG_BODY+r'>[ \t]*(?:\r?\n)?','',text,flags=re.I)
        text=append_head(text,'<link rel="canonical" href="'+html.escape(canonical,quote=True)+'">')
        p.write_text(text,encoding='utf-8');changed.append(filename)
        if flags.get('siteEnabled',True) and flags.get(flag,True): sitemap.append(canonical)
    (root/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+''.join('  <url><loc>'+xml_escape(url)+'</loc></url>\n' for url in sitemap)+'</urlset>\n',encoding='utf-8')
    (root/'robots.txt').write_text('User-agent: *\nAllow: /\nDisallow: '+urlsplit(base).path+'admin/\nSitemap: '+base+'sitemap.xml\n',encoding='utf-8')
    return changed+['sitemap.xml','robots.txt']

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('export',type=Path);p.add_argument('root',nargs='?',type=Path,default=Path('.'))
    p.add_argument('--base-url',default='https://jsa-properties.netlify.app/')
    args=p.parse_args()
    raw=json.loads(args.export.read_text(encoding='utf-8-sig'))
    for filename in apply(args.root,raw,args.base_url):print('Updated',filename)
if __name__=='__main__':main()
