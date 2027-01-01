# The fonts of the known pages whose letters stand for others: their names, and what each of their signs stands beside.   python fonts.py <folder with pdfs/>
import collections, logging, os, sys
from pypdf import PdfReader
logging.disable(50)
ODD = set('¼½¾þÞðÐÀÂÁÃÄÅ$%¤¦§¨©ª«¬®¯°±²³´µ¶·¸¹º»¿×÷Øßæçèéêëìíîïñòóôõöøùúûüýÿ\x02\x01')
seen = collections.defaultdict(lambda: collections.defaultdict(list)); where = collections.defaultdict(set)
for d, _, fs in os.walk(os.path.join(sys.argv[1], 'pdfs')):
    for f in fs:
        try:
            page = PdfReader(os.path.join(d, f)).pages[0]; out = []
            def visit(text, cm, tm, font, size):
                name = str((font or {}).get('/BaseFont', '?')).split('+')[-1]
                for c in text: out.append((c, name))
            page.extract_text(visitor_text=visit)
            for i, (c, n) in enumerate(out):
                if c in ODD or ord(c) < 9 or 14 <= ord(c) < 32:
                    where[n].add(f)
                    if len(seen[n][c]) < 3: seen[n][c].append(''.join(x for x, _ in out[max(0, i - 14):i + 14]).replace('\n', ' '))
        except Exception as e: pass
for n in sorted(seen, key=lambda n: -len(where[n])):
    if not (n.startswith('Adv') or any(k in n for k in ('Pi', 'Sym', 'Math', 'MT', 'CMSY', 'CMR', 'CMMI')) or len(seen[n]) > 2): continue
    print(f'## {n}  on {len(where[n])} pages, as {sorted(where[n])[0][:20]}')
    for c, l in sorted(seen[n].items()): print(f'     U+{ord(c):04X} {c!r}: ' + '  |  '.join(repr(x) for x in l[:2]))
