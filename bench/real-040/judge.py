# The same bytes read by feedparser and lxml: does every entry and every file come home?
import base64, json, re, html
import feedparser
from lxml import html as H
from urllib.parse import urljoin, unquote
A = json.load(open("real/answers.json", encoding="utf-8")); n = lambda s: re.sub(r"\W+", "", html.unescape(re.sub(r"<[^>]+>", "", s or ""))).lower(); bare = lambda u: unquote(re.sub(r"^https?://(www\.)?", "", (u or "").split("#")[0])).rstrip("/")
print("| feed | entries | titles | links | with its date | with text | remarks |\n|---|---:|---:|---:|---:|---:|---|")
for a in [x for x in A if x["what"] == "feed"]:
    if a.get("failed"): print(f"| {a['url'][:60]} | | | | | | FAILED: {a['failed'][:90]} |"); continue
    if not a["raw"]: print(f"| {a['url'][:60]} | | | | | | the judge could not fetch it |"); continue
    f = feedparser.parse(base64.b64decode(a["raw"])); E = f.entries; parts = re.split(r"(?m)^## ", a["markdown"])[1:]; heads = [n(re.sub(r"^\[((?:\\\\.|[^\]])*)\]\(.*$", r"\1", p.split("\n")[0])) for p in parts]; got = {bare(l["url"]) for l in a["links"]}; blob = n(re.sub(r"\\([^\w\s])", r"\1", re.sub(r"\]\((?:[^()]|\([^()]*\))*\)", "]", a["markdown"])))
    t = sum(n(e.get("title", "")) in blob for e in E); l = sum(bare(e.get("link", "")) in got for e in E); d = sum(bool(e.get("published") or e.get("updated")) and (str(e.get("published") or e.get("updated"))[:16] in a["markdown"]) for e in E); dated = sum(bool(e.get("published") or e.get("updated")) for e in E)
    def body(e): return (e.get("content") or [{}])[0].get("value") or e.get("summary", "")
    withtext = [e for e in E if len(n(body(e))) > 60]; w = sum(n(body(e))[:40] in blob for e in withtext)
    print(f"| {a['url'][8:62]} | {len(heads)}/{len(E)} | {t}/{len(E)} | {l}/{len(E)} | {d}/{dated} | {w}/{len(withtext)} | {a['meta'].get('format')} {f.version}; {'; '.join(a.get('notes') or [])[:90]}; {a['ms']} ms |")
    for e in E:
        if n(e.get("title", "")) not in blob or bare(e.get("link", "")) not in got: print(f"  missing: {e.get('title', '')[:70]} -> {e.get('link', '')[:90]}"); break
    for e in withtext:
        if n(body(e))[:40] not in blob: print(f"  text not found: {n(body(e))[:60]} ({e.get('title', '')[:50]})"); break
print("\n| page | files linked | listed | pictures listed | not listed |\n|---|---:|---:|---:|---|"); DOC = re.compile(r"\.(pdf|docx?|xlsx?|pptx?|csv|epub|odt|ods|rtf)($|[?#])", re.I)
for a in [x for x in A if x["what"] == "page"]:
    if a.get("failed") or not a["raw"]: print(f"| {a['url'][:60]} | | | | {a.get('failed', 'the judge could not fetch it')[:90]} |"); continue
    doc = H.fromstring(base64.b64decode(a["raw"])); want = []
    for e in doc.iter("a", "embed", "object", "iframe"):
        u = e.get("href") or e.get("src") or e.get("data")
        if u and DOC.search(u): u = urljoin(a["url"], u.strip()); want.append(u) if u not in want else None
    have = [x["url"] for x in a.get("attachments") or []]; lost = [u for u in want if bare(u) not in {bare(h) for h in have}]
    print(f"| {a['url'][8:70]} | {len(want)} | {len(want) - len(lost)} | {sum(bool(re.search(r'[.](png|jpe?g|gif|webp)', h, re.I)) for h in have)} | {len(lost)}: {', '.join(x[-60:] for x in lost[:3])} {a.get('attachmentNote') or ''} |")
