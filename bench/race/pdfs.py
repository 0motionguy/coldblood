"""One reader of PDFs over the pages of pdf_set.py, one page after the other, with its own defaults for a computer without a graphics card.
   python bench/race/pdfs.py <reader> <folder>/bench_data      -> bench_data/<reader>/, the form the benchmark's own counter wants, and times-<reader>.json beside it"""

import json
import os
import re
import subprocess
import sys
import time
from importlib.metadata import version


def docling():  # README: converter.convert(source).document.export_to_markdown()
    from docling.document_converter import DocumentConverter

    c = DocumentConverter()
    return "docling", lambda f: c.convert(f).document.export_to_markdown()


def marker():  # README, "Use from python"; fast is its mode for a computer without a graphics card
    from marker.config.parser import ConfigParser
    from marker.converters.pdf import PdfConverter
    from marker.models import create_model_dict
    from marker.output import text_from_rendered

    p = ConfigParser({"output_format": "markdown", "mode": "fast"})
    c = PdfConverter(
        config=p.generate_config_dict(), artifact_dict=create_model_dict(), processor_list=p.get_processors(), renderer=p.get_renderer()
    )
    return "marker-pdf", lambda f: text_from_rendered(c(f))[0]


def mineru():  # README, "Python SDK": parse(file, tier).markdown(); basic is its tier with the small models, without the large one
    from mineru import parse

    return "mineru", lambda f: parse(f, tier="basic").markdown()


def markitdown():
    from markitdown import MarkItDown

    m = MarkItDown(enable_plugins=False)
    return "markitdown", lambda f: m.convert(f).text_content


def pymupdf4llm():
    import pymupdf4llm as p

    return "pymupdf4llm", lambda f: p.to_markdown(f, show_progress=False)


def pypdfium2():
    import pypdfium2 as p

    return "pypdfium2", lambda f: "\n\n".join(x.get_textpage().get_text_bounded() for x in p.PdfDocument(f))


def pypdf():
    from pypdf import PdfReader

    return "pypdf", lambda f: "\n\n".join(x.extract_text() or "" for x in PdfReader(f).pages)


def pdfminer():
    from pdfminer.high_level import extract_text

    return "pdfminer.six", extract_text


def pdfplumber():
    import pdfplumber as p

    def read(f):
        with p.open(f) as d:
            return "\n\n".join(x.extract_text() or "" for x in d.pages)

    return "pdfplumber", read


def program(name, *args):
    """A program of its own, as its README calls it: its time holds its start."""

    def ready():
        said = subprocess.run([f"./{name}", "--version"], capture_output=True, text=True).stdout
        return (re.search(r"[\d.]+\d", said) or [""])[0], lambda f: subprocess.run(
            [f"./{name}", *args, f], check=True, capture_output=True, timeout=120
        ).stdout.decode("utf-8", "replace")

    return ready


READERS = {f.__name__: f for f in (docling, marker, mineru, markitdown, pymupdf4llm, pypdfium2, pypdf, pdfminer, pdfplumber)}
READERS |= {"bloodparse": program("bloodparse", "parse", "--format", "markdown"), "pdfblood": program("pdfblood", "markdown")}
name, folder = sys.argv[1], sys.argv[2]
t0 = time.perf_counter()
package, read = READERS[name]()
number = package if package[:1].isdigit() else version(package)
start = time.perf_counter() - t0
names = open(os.path.join(os.path.dirname(__file__), "unseen-pdfs.txt"), encoding="utf-8").read().split()
try:
    read(f"{folder}/pdfs/{names[0]}")  # (warm: whatever it fetches or makes ready at its first page does not count)
except Exception as e:
    print("first page:", repr(e)[:300], flush=True)
ms, broke = {}, []
for n in names:
    t = time.perf_counter()
    try:
        text = read(f"{folder}/pdfs/{n}") or ""
    except Exception as e:
        text = ""
        broke.append(f"{n}: {e!r}"[:200])
    ms[n] = round((time.perf_counter() - t) * 1000, 1)
    out = f"{folder}/{name}/{n[:-4]}_pg1_repeat1.md"
    os.makedirs(os.path.dirname(out), exist_ok=True)
    # (the counter finds every text in an answer of a single sign: an answer without a letter has to be an empty one)
    open(out, "w", encoding="utf-8").write(text if re.search(r"[^\W_]", text) else "")
    if len(ms) % 25 == 0:
        print(f"{len(ms)} pages, {sum(ms.values()) / len(ms):.0f} ms each", flush=True)
v = sorted(ms.values())
json.dump({"reader": name, "version": number, "start": round(start, 1), "broke": broke, "ms": ms}, open(f"{folder}/times-{name}.json", "w"))
print(name, number, f"{len(v)} pages, {sum(v) / len(v):.0f} ms each, middle {v[len(v) // 2]:.0f}, slowest {v[-1]:.0f}, made ready in {start:.1f} s, broke on {len(broke)}", *broke[:1])
