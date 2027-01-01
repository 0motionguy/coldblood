"""One reader in Python over the 511 test pages of WCXB: all in memory first, then one page after the other, called the way its own README or manual shows it.
   python bench/race/readers.py <reader> <folder of the benchmark> <folder for the answers>     -> answers-<reader>.json, times-<reader>.json
   python bench/race/readers.py <reader> twelve <folder for the answers>                        the twelve pages of the page's own speed test, the best time of each counts"""

import glob
import gzip
import io
import json
import os
import platform
import sys
import time
from importlib.metadata import version


def trafilatura():
    import trafilatura as t

    return "trafilatura", lambda html, url: t.extract(
        html, url=url, output_format="markdown", include_links=True, include_tables=True, include_comments=True, favor_recall=True
    )


def crawl4ai():
    from crawl4ai.content_filter_strategy import PruningContentFilter
    from crawl4ai.content_scraping_strategy import LXMLWebScrapingStrategy
    from crawl4ai.markdown_generation_strategy import DefaultMarkdownGenerator

    strip, write = LXMLWebScrapingStrategy(), DefaultMarkdownGenerator(content_filter=PruningContentFilter())
    return "crawl4ai", lambda html, url: write.generate_markdown(
        strip.scrap(url, html).cleaned_html, base_url=url, citations=False
    ).fit_markdown


def markitdown():
    from markitdown import MarkItDown

    m = MarkItDown(enable_plugins=False)
    return "markitdown", lambda html, url: m.convert_stream(
        io.BytesIO(html.encode("utf-8", "replace")), file_extension=".html", url=url
    ).text_content


def docling():  # converter.convert(source).document.export_to_markdown()
    from docling.datamodel.base_models import DocumentStream, InputFormat
    from docling.document_converter import DocumentConverter

    c = DocumentConverter(allowed_formats=[InputFormat.HTML])
    return "docling-slim", lambda html, url: c.convert(
        DocumentStream(name="page.html", stream=io.BytesIO(html.encode("utf-8", "replace")))
    ).document.export_to_markdown()


def unstructured():  # elements = partition(...); print("\n\n".join([str(el) for el in elements]))
    from unstructured.partition.html import partition_html

    return "unstructured", lambda html, url: "\n\n".join(str(e) for e in partition_html(text=html))


def beautifulsoup():  # "extracting all the text from a page: print(soup.get_text())", with the parser its manual calls very fast
    from bs4 import BeautifulSoup

    return "beautifulsoup4", lambda html, url: BeautifulSoup(html, "lxml").get_text()


def html2text():
    import html2text as h

    return "html2text", lambda html, url: h.html2text(html, baseurl=url)


def langchain():  # Html2TextTransformer().transform_documents(docs)
    from langchain_community.document_transformers import Html2TextTransformer
    from langchain_core.documents import Document

    t = Html2TextTransformer()
    return "langchain-community", lambda html, url: t.transform_documents([Document(page_content=html)])[0].page_content


def pandoc():  # pandoc -f html -t gfm; raw HTML left out, for it would stay in the Markdown
    import pypandoc

    return "pypandoc-binary", lambda html, url: pypandoc.convert_text(html, "gfm-raw_html", format="html", extra_args=["--wrap=none"])


READERS = {f.__name__: f for f in (trafilatura, crawl4ai, markitdown, docling, unstructured, beautifulsoup, html2text, langchain, pandoc)}


def machine():
    try:
        return next(x.split(":")[1].strip() for x in open("/proc/cpuinfo") if x.startswith("model name"))
    except (OSError, StopIteration):
        return platform.processor()


name, folder, out = sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else "."
package, read = READERS[name]()
facts = {
    "reader": name,
    "version": version(package),
    "python": platform.python_version(),
    "machine": machine(),
    "at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
}
if name == "pandoc":
    import pypandoc

    facts["version"] = pypandoc.get_pandoc_version()
os.makedirs(out, exist_ok=True)

if folder == "twelve":
    pages = json.load(open(os.path.join(os.path.dirname(__file__), "../../site/sample/pages.json"), encoding="utf-8"))
    best, rounds, until = [1e9] * len(pages), 0, time.perf_counter() + 20
    while rounds < 3 or (rounds < 40 and time.perf_counter() < until):
        for i, html in enumerate(pages):
            t = time.perf_counter()
            read(html, "https://page.example/")
            best[i] = min(best[i], (time.perf_counter() - t) * 1000)
        rounds += 1
    second = round(1000 * len(pages) / sum(best), 2)
    json.dump({**facts, "second": second, "best": [round(x, 2) for x in best]}, open(f"{out}/twelve-{name}.json", "w"))
    print(name.ljust(18), facts["version"].ljust(12), second, "of the twelve pages a second")
    raise SystemExit

pages = []
for f in sorted(glob.glob(f"{folder}/test/ground-truth/*.json")):
    number = os.path.basename(f)[:-5]
    url = json.load(open(f, encoding="utf-8")).get("url") or "https://example.com/"
    pages.append((number, url, gzip.open(f"{folder}/test/html/{number}.html.gz").read().decode("utf-8", "replace")))
for _, url, html in pages[:5]:  # (warm)
    try:
        read(html, url)
    except Exception:
        pass
answers, ms, broke = {}, {}, []
for number, url, html in pages:
    t = time.perf_counter()
    try:
        answers[number] = read(html, url) or ""
    except Exception as e:  # (it broke on this one: the time counts, the answer is empty)
        answers[number] = ""
        broke.append(f"{number}: {e!r}"[:160])
    ms[number] = round((time.perf_counter() - t) * 1000, 2)
json.dump(answers, open(f"{out}/answers-{name}.json", "w", encoding="utf-8"), ensure_ascii=False)
json.dump({**facts, "broke": broke, "ms": ms}, open(f"{out}/times-{name}.json", "w", encoding="utf-8"))
took = sorted(ms.values())
print(
    name.ljust(18),
    facts["version"].ljust(12),
    f"{len(pages)} pages in {sum(took) / 1000:.1f} s, middle {took[len(took) // 2]} ms, slowest {took[-1]} ms, broke on {len(broke)}",
    *broke[:1],
)
