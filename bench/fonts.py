# Fonts that name their glyphs "C0", "C14": what stands beside each, and how the font is made.   python fonts.py <folder with pdfs/>
import collections, logging, os, re, sys
from pypdf import PdfReader
logging.disable(50)
seen = collections.defaultdict(lambda: collections.defaultdict(list)); made = {}; where = collections.defaultdict(set); count = collections.defaultdict(collections.Counter)
for d, _, fs in os.walk(os.path.join(sys.argv[1], 'pdfs')):
    for f in fs:
        try:
            page = PdfReader(os.path.join(d, f)).pages[0]; out = []
            def visit(text, cm, tm, font, size):
                name = str((font or {}).get('/BaseFont', '?')).split('+')[-1].lstrip('/')
                out.append((text, name))
            page.extract_text(visitor_text=visit)
            fonts = (page.get('/Resources') or {}).get('/Font') or {}
            for k in fonts:
                o = fonts[k].get_object(); n = str(o.get('/BaseFont', '?')).split('+')[-1].lstrip('/')
                e = o.get('/Encoding'); e = e.get_object() if e is not None else None
                diff = [str(x) for x in e.get('/Differences', [])] if hasattr(e, 'get') else str(e)
                made[n] = (str(o.get('/Subtype')), 'with map' if '/ToUnicode' in o else 'no map', str(diff)[:900])
            flat = ''.join(t for t, _ in out); owner = [n for t, n in out for _ in t]
            for m in re.finditer(r'/C\d{1,3}', flat):
                n = owner[m.start()]; where[n].add(f); count[n][m[0]] += 1
                if len(seen[n][m[0]]) < 4: seen[n][m[0]].append(flat[max(0, m.start() - 22):m.end() + 16].replace('\n', ' '))
            for m in re.finditer(r'[¼½þÞð]', flat):
                n = owner[m.start()]; count[n][m[0]] += 1
                if 'Adv' in n and len(seen[n][m[0]]) < 3: where[n].add(f); seen[n][m[0]].append(flat[max(0, m.start() - 22):m.end() + 16].replace('\n', ' '))
        except Exception as e: pass
for n in sorted(seen, key=lambda n: -len(where[n])):
    print(f'## {n}  on {len(where[n])} pages: {sorted(x[:16] for x in where[n])[:6]}')
    print('     ', made.get(n))
    for c, l in sorted(seen[n].items(), key=lambda x: (len(x[0]), x[0])): print(f'     {c:6} {count[n][c]:3}: ' + '  |  '.join(repr(x) for x in l))
