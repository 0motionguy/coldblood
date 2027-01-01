# Measurements

Everything here was run on one PC (Ryzen 9 5950X, Windows 11, Node 22.19) on 31 December 2026 and 1 January 2027, and everything can be repeated.

## Speed

```sh
npm run build && node bench/speed.mjs
```

One core, best and middle of seven runs, without the time it takes to fetch the page:

| Page | In | Out | Best | Middle |
|---|---:|---:|---:|---:|
| EPA, how greenhouse gases are counted | 128 KB | 64 KB | 4.6 ms | 5.1 ms |
| CISA, exploited vulnerabilities | 288 KB | 25 KB | 4.2 ms | 5.1 ms |
| arXiv, a day of AI papers | 1,177 KB | 861 KB | 25.8 ms | 29.2 ms |
| Wikipedia, every Nvidia card | 3,634 KB | 804 KB | 79.3 ms | 86.1 ms |
| NIST FIPS 203, a PDF of 56 pages | 1,252 KB | 124 KB | 82.3 ms | 95.6 ms |

Twelve pages of the United States government, 155 KB each, out of memory, on one core. Of many rounds the best time of each page counts, for whatever else runs on a computer only makes a reading longer. All six ran within ten minutes, each called as it is written below. Beside it, how many of the 511 pages of the next chapter each reads right:

| Reader | Pages a second | Right of 511 |
|---|---:|---:|
| bloodstream 0.3.0, `minimal: true` | 3,553 | 363 |
| firecrawl-blood 0.6.0, `fcb serve`, with the way there and back on the same machine | 780 | 383 |
| **Coldblood** | 699 | 418 |
| bleedability 0.1.0 | 100 | 422 |
| trafilatura 2.4.0, `favor_recall=True` | 31 | 401 |
| Defuddle 0.19.13, with linkedom | 2.9 | 409 |

(Coldblood ran before and after the others and gave 699 and 701. The lower one counts.) The page of this project reads the same twelve on every core of your own machine and tells you the number.

## Bringing a whole website home

The documentation of Python, 544 pages, the folder `Doc/html` that comes with Python 3.13 for Windows (or the archive from [docs.python.org](https://docs.python.org/3/download.html)). It stands on the same computer, and every answer takes 50 ms to begin, like one from a server not far away. Each crawler begins at the front page, follows the links and writes one file a page; the whole program counts, from its start to its end. In a box without a network, eight cores for website and crawler together, the middle of several runs, on 1 January 2027:

| Crawler | As it comes | Requests at once then | At most 16 at once | Pages |
|---|---:|---:|---:|---:|
| **Coldblood**, `coldblood crawl` | 2.2 s | 16 | 2.2 s | 535 |
| firecrawl-blood 0.6.0, `fcb crawl` | 3.8 s | 8 | 2.0 s | 538 |
| Scrapy 2.20 with html2text | 54 s | 8 | 51 s | 540 |
| Crawl4AI 0.9.7, breadth first, its HTTP road | 72 s | 5 | 60 s | 539 |
| spider 2.55 (Rust), brings HTML, no Markdown | 2.0 s | 20 |  | 539 |

What takes Scrapy and Crawl4AI their time here is not the website but turning the pages into Markdown. Coldblood goes up to 16 requests while a site stays quick and leaves out a page that says the same as another one.

```sh
npm run build && node bench/crawl.mjs Doc/html          # Coldblood
node bench/crawl.mjs serve Doc/html                     # the same website for any other: http://127.0.0.1:8099/
fcb crawl http://127.0.0.1:8099/ --limit 1000 --max-depth 50 --out pages/
```

```python
class Docs(CrawlSpider): rules = (Rule(LinkExtractor(), callback="page", follow=True),)      # Scrapy; page() writes html2text's answer
AsyncWebCrawler(crawler_strategy=AsyncHTTPCrawlerStrategy())                                 # Crawl4AI, with BFSDeepCrawlStrategy(max_depth=50, max_pages=1000)
```

## Reading PDFs: olmOCR-bench

[olmOCR-bench](https://huggingface.co/datasets/allenai/olmOCR-bench) (Allen Institute for AI) puts questions to what a reader makes of a PDF page: does this sentence stand there, does this one come before that one, which cell is to the left of 17.3, and does the page's head stay out. Its counter is its own (`olmocr.bench.benchmark`, at commit f7cfe4c), and so is the mean of the parts.

```sh
pip install "olmocr[bench]" && hf download allenai/olmOCR-bench --repo-type dataset --local-dir olmocr-bench
npm run build && node bench/pdf.mjs olmocr-bench/bench_data
python -m olmocr.bench.benchmark --dir olmocr-bench/bench_data --candidate coldblood --skip_baseline
```

Our second reader was built on 491 of the 747 pages of the four parts that are not mostly scans. The other 256 nobody here has opened; they were only counted, after each larger change while the readers were made: 54.0, 58.4, 60.1, 60.1, 73.9 and, on 1 January 2027, 75.6. Nineteen of them are pictures without any text, which none of these readers can read; the table is about the 237 that are left and their 960 questions, in per cent answered right:

| Reader | Mean | Heads and feet | Small text | Columns | Tables | A page takes |
|---|---:|---:|---:|---:|---:|---:|
| **Coldblood** | 75.6 | 59.5 | 83.3 | 81.1 | 78.4 | 18 ms |
| bloodparse 0.2.0, the program, without its OCR | 74.0 | 55.5 | 83.3 | 79.7 | 77.3 | 27 ms, with its start |
| pdfblood 0.7.1 | 63.4 | 26.3 | 68.3 | 86.0 | 72.7 | 24 ms, with its start |
| pymupdf4llm 2.3, with its layout network | 56.8 | 29.6 | 48.3 | 77.4 | 71.9 | 750 ms |
| pypdfium2 5.16 | 45.7 | 34.4 | 71.7 | 76.7 | 0 | 40 ms |
| pypdf 7.4 | 43.7 | 35.6 | 71.7 | 67.4 | 0 | 48 ms |
| pdfminer.six 20260107 | 38.6 | 29.1 | 60.0 | 65.1 | 0 | 116 ms |
| MarkItDown 0.1.10 (Microsoft) | 34.1 | 32.4 | 36.7 | 50.5 | 17.0 | 276 ms |
| pdfplumber 0.11.11 | 15.4 | 35.2 | 11.7 | 14.6 | 0 | 159 ms |

[bloodparse](https://github.com/doug-andrade/bloodparse) (Apache 2.0) reads PDFs best of all the others, so since 1 January 2027 its own reader is ours as well: without PDFium, which it takes for what that reader leaves, and sealed like the other engines. What Coldblood adds to it are rules for page numbers and the running heads around them (`engine/paper/heads.blood`). For the files and pages it leaves Coldblood has a second one, [pdfsheaf](https://github.com/Hilani/pdfsheaf) with our own tables, which alone has 60.0 here. bloodparse's README says that 60 % of this benchmark's pages went into its rules, so some of these pages are among them. With the pages drawn anew a thousand times, Coldblood is ahead of bloodparse in 988, and of pdfblood, pymupdf4llm and the five below them in every one. A quarter of the mean is about heads and feet, the lines that stand alike on every page; bloodparse and Coldblood take them out on purpose. Readers that look at the page with a large neural network and a graphics card do better than all of these.

Each was called as its README shows it, with its defaults: `bloodparse parse file --format markdown --no-ocr`, `pdfblood markdown file`, `pymupdf4llm.to_markdown(file)`, `page.get_textpage().get_text_bounded()`, `page.extract_text()` (pypdf and pdfplumber), `MarkItDown().convert(file).text_content`, `pdfminer.high_level.extract_text(file)`. pymupdf4llm and MarkItDown had eight cores for their networks, the others need one. An answer without a single letter was counted as empty: the counter finds every text in an answer that consists of one sign.

## What a website is built with

Sixty websites drawn by lot out of the hosts of WCXB's development pages. Each front page was asked once, on 31 December 2026, and the same answer was given to all four programs in a box without a network:

| Program | Products it names | Of those that two others agree on |
|---|---:|---:|
| **Coldblood**, the page alone | 789 | 276 of 312 |
| httpx 1.13.1, `-td` | 433 | 276 of 290 |
| webanalyze 0.4.6, with the open list of webappanalyzer | 278 | 238 of 370 |
| WhatWeb 0.6.4, `--aggression 1` | 119 | 100 of 394 |

With the public name records of the domain, which `coldblood autopsy` asks for as well, it is 1,233. Every finding says where it stands. Of those from the page alone 418 only Coldblood has: forty were drawn by lot and looked up by hand, and 39 are right. What it misses of the things two others agree on are above all names that follow from another finding ("Amazon Web Services" where it says CloudFront). Thirty-one of its findings come from signs that were added after a first look at this comparison; those were tried on 2,008 other pages for false ones. Two names of one thing count once; a header, or a language that only follows from another finding, counts for nobody. WhatWeb hung on one page and answered for 53 of the 60.

```sh
npm run build && node bench/stack.mjs record pages/ hosts.txt    # your own hosts, one a line
node bench/stack.mjs serve pages/ 80                             # in the box: every page under its own name
httpx -l urls.txt -td -json -duc > httpx.json                    # urls.txt: http://<host>/
webanalyze -hosts urls.txt -apps technologies.json -crawl 0 -output json > webanalyze.json
whatweb --input-file=urls.txt --log-json=whatweb.json --aggression 1
node bench/stack.mjs count pages/ httpx=httpx.json webanalyze=webanalyze.json whatweb=whatweb.json
```

## Which addresses a website asks for its data

The front pages of fifteen well-known tech websites (Linear, Vercel, Notion, GitHub, Discord, Twitch, Lichess, tldraw, Excalidraw, Supabase, Sentry, PostHog, Hugging Face, Figma, The Verge) and the 738 programs they name, 60 MB. Each was asked once, on 31 December 2026, and the same files were given to all three programs in a box without a network:

| Program | Addresses for data | Of them Coldblood has |
|---|---:|---:|
| **Coldblood**, `drill` | 385 | 385 |
| [LinkFinder](https://github.com/GerbenJavado/LinkFinder), its pattern at commit 1debac5 | 312 | 311 |
| [katana](https://github.com/projectdiscovery/katana) 1.9.0, `-jc -jsl -d 3` | 43 | 42 |

One measure for all: an address counts when its path says that it gives data (`/api/...`, `/v1/...`, `/graphql` and the like). Pages about an API do not count, nor does a developer's own machine, and two that differ only in what follows the question mark are one. The one that LinkFinder has and Coldblood has not is an example in a text ("/api/pay timeout, 38 sessions today"), and katana's is a video player.

LinkFinder's whole list is 30,390 entries long, for it names every path it sees: that is what it is made for. katana walks through whole websites, and only its reading of programs is looked at here. In all Coldblood names 445 doors, 84 of them with GET or POST and the like, and nine open lines. Forty were drawn by lot and looked up by hand where they stand: 39 are what a program asks, one is a film whose address looks like an API's.

```sh
npm run build && node bench/doors.mjs record kept/ hosts.txt     # your own hosts, one a line: page and programs, each asked once
node bench/doors.mjs serve kept/                                 # in the box: http://127.0.0.1:8099/0/ is the first of them, /1/ the second
for n in $(seq 0 14); do katana -u http://127.0.0.1:8099/$n/ -jc -jsl -kb-endpoints -d 3 -do -silent -jsonl -or -ob -duc -nc -timeout 5 > katana/$n.jsonl; done
node bench/doors.mjs count kept/ katana=katana/ draw=40
```

## Reading right: WCXB

[WCXB](https://github.com/Murrough-Foley/web-content-extraction-benchmark) is a public benchmark of 2,008 web pages with their content marked by hand: articles, documentation, forums, products, listings. These are its 511 test pages and its own formula: the words a reader found against the words that belong to the content (F1).

**The race runs in the open.** The workflow [race](https://github.com/0motionguy/coldblood/actions/workflows/race.yml) lets every reader read the same pages on one of GitHub's own machines, one reader after the other and one page after the other, and counts with the benchmark's formula. This is [the run](https://github.com/0motionguy/coldblood/actions/runs/53084210580) of 1 January 2027 (AMD EPYC 9V74, four of its cores, Node 22.24.0, Python 3.14.4):

| Reader | Version | F1 | Precision | Words kept | Right of 511 | All 511 in | Of the twelve pages a second |
|---|---|---:|---:|---:|---:|---:|---:|
| **Coldblood, `--sharp`** | 0.1.0 | 0.888 | 0.846 | 0.974 | 425 | 0.84 s | 573 |
| bleedability | 0.1.0 | 0.886 | 0.875 | 0.931 | 422 | 3.2 s | 108 |
| **Coldblood** | 0.1.0 | 0.881 | 0.833 | 0.979 | 418 | 0.64 s | 751 |
| trafilatura, `favor_recall=True` | 2.4.0 | 0.867 | 0.875 | 0.897 | 401 | 9.4 s | 39 |
| Defuddle | 0.19.13 | 0.863 | 0.868 | 0.905 | 409 | 63 s | 5.0 |
| firecrawl-blood | 0.6.0 | 0.842 | 0.773 | 0.978 | 383 | 0.65 s | 835 |
| Readability (Mozilla, Firefox's reader) with Turndown | 0.6.0 | 0.837 | 0.878 | 0.852 | 387 | 64 s | 5.0 |
| bloodstream, `minimal: true` | 0.3.0 | 0.817 | 0.751 | 0.960 | 363 | 0.15 s | 3,750 |
| Crawl4AI, `fit_markdown` | 0.9.7 | 0.795 | 0.725 | 0.944 | 346 | 42 s | 8.0 |
| pandoc, without raw HTML | 3.9 | 0.785 | 0.701 | 0.976 | 324 | 74 s | 3.4 |
| Unstructured | 0.27.40 | 0.777 | 0.701 | 0.955 | 325 | 98 s | 5.8 |
| Docling (IBM) | 2.159.2 | 0.756 | 0.667 | 0.964 | 306 | 40 s | 8.6 |
| MarkItDown (Microsoft) | 0.1.10 | 0.721 | 0.611 | 0.988 | 251 | 23 s | 18 |
| LangChain, `Html2TextTransformer` | 0.4.2 | 0.720 | 0.610 | 0.986 | 253 | 8.6 s | 49 |
| html2text | 2025.4.15 | 0.719 | 0.609 | 0.986 | 251 | 9.5 s | 44 |
| Jina Reader, a cloud |  | 0.714 | 0.606 | 0.975 | 253 | 178 s |  |
| Beautiful Soup, `get_text()` | 4.15.0 | 0.714 | 0.612 | 0.963 | 247 | 5.9 s | 73 |

The seconds are for the reading alone, out of memory. The last column is one core over the twelve pages of the speed test, the best time of each. A cloud's time holds the way there and back. The last ones in the table turn the whole page into text and do not choose, so they keep nearly every word and much else. The bar of 0.8 was fixed before the count.

Measured on our own computer with the same formula: rs-trafilatura 0.2, by the author of the benchmark, 0.891 and 430 right as plain text, 0.856 and 411 as Markdown; trafilatura as it comes, without `favor_recall`, 0.862 and 396; readability-lxml 0.9 with markdownify 0.765 and 358; node-html-markdown 2.0.0 0.720 and 253.

What is more than chance: with the 511 pages drawn anew two thousand times, Coldblood is ahead of trafilatura in 97 of a hundred draws and of Defuddle in 99, with `--sharp` of both in more than 99, and either way of every reader below them in all of them. [bleedability](https://github.com/v2nt/bleedability), Mozilla's Readability written anew in Blood, is ahead of Coldblood in 76 and level with `--sharp` (40 to 60): it leaves more out, and loses more words of the content. The plain text of [rs-trafilatura](https://github.com/murroughfoley/rs-trafilatura) is ahead of Coldblood in 84 and level with `--sharp` (61 to 39).

To repeat it: press "Run workflow" in a fork of your own, or at home

```sh
git clone https://github.com/Murrough-Foley/web-content-extraction-benchmark
npm run build && node bench/wcxb.mjs web-content-extraction-benchmark                     # Coldblood alone
(cd bench/race && npm install) && pip install -r bench/race/requirements.txt
node bench/race/readers.mjs defuddle web-content-extraction-benchmark out/                # one of the others; those in Python: readers.py
node bench/race/count.mjs web-content-extraction-benchmark out/                           # the table
```

The count leaves program code as it stands. Until the last day of 2026 ours took the `<` in a program for a tag and dropped what followed it; without that every reader has 0.001 to 0.003 more.

How the others are called, each the way its own README shows it ([`race/readers.mjs`](race/readers.mjs), [`race/readers.py`](race/readers.py)):

```js
await Defuddle(parseHTML(html).document, url, { markdown: true, useAsync: false })   // with linkedom
new Readability(new JSDOM(html, { url }).window.document).parse().content            // then through Turndown with its tables
htmlToMarkdown(html, { minimal: true, origin: url })                                 // bloodstream
convert(html, "markdown", { url })                                                   // bleedability, the WebAssembly package of its release
NodeHtmlMarkdown.translate(html)
```

```rust
extract_with_options(&html, &Options { output_markdown: true, include_links: true, include_tables: true, url: Some(url), ..Options::default() })   // rs-trafilatura
```

```python
trafilatura.extract(html, url=url, output_format="markdown", include_links=True, include_tables=True, include_comments=True, favor_recall=True)
markdownify(Document(html, url=url).summary())                                        # readability-lxml
MarkItDown(enable_plugins=False).convert_stream(io.BytesIO(html.encode()), file_extension=".html", url=url).text_content
DocumentConverter(allowed_formats=[InputFormat.HTML]).convert(stream).document.export_to_markdown()   # Docling
"\n\n".join(str(e) for e in partition_html(text=html))                                 # Unstructured
Html2TextTransformer().transform_documents([Document(page_content=html)])             # LangChain
BeautifulSoup(html, "lxml").get_text()                                                # Beautiful Soup
pypandoc.convert_text(html, "gfm-raw_html", format="html")                            # pandoc
DefaultMarkdownGenerator(content_filter=PruningContentFilter())                       # Crawl4AI: its own cleaning first, then fit_markdown
html2text.html2text(html, baseurl=url)
```

`fcb scrape http://127.0.0.1:8080/<page>.html --markdown`, the pages served from the same machine, its cloud switched off.

Any reader can hand in its answers: `node bench/wcxb.mjs <folder> name=answers.json`, a file with `{ "<id of the page>": "<its text>" }`.
