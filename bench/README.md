# Measurements

The races of the readers run in the open, on GitHub's own machines, and anybody can start them again: [race](https://github.com/0motionguy/coldblood/actions/workflows/race.yml) and [race of the PDF readers](https://github.com/0motionguy/coldblood/actions/workflows/race-pdf.yml). Everything else here was run on one PC (Ryzen 9 5950X, Windows 11, Node 22.19) on 31 December 2026 and 1 January 2027, and can be repeated as well.

## Speed

```sh
npm run build && node bench/speed.mjs
```

One core, best and middle of seven runs, without the time it takes to fetch the page:

| Page | In | Out | Best | Middle |
|---|---:|---:|---:|---:|
| EPA, how greenhouse gases are counted | 128 KB | 64 KB | 3.2 ms | 3.5 ms |
| CISA, exploited vulnerabilities | 288 KB | 25 KB | 5.2 ms | 6.8 ms |
| arXiv, a day of AI papers | 1,177 KB | 861 KB | 19.3 ms | 20.0 ms |
| Wikipedia, every Nvidia card | 3,634 KB | 804 KB | 61.1 ms | 63.7 ms |
| NIST FIPS 203, a PDF of 56 pages | 1,252 KB | 124 KB | 64.2 ms | 68.1 ms |

Twelve pages of the United States government, 155 KB each, out of memory, on one core. Of many rounds the best time of each page counts, for whatever else runs on a computer only makes a reading longer. It is a part of the public race of the chapter [Reading right](#reading-right-wcxb) ([the run](https://github.com/0motionguy/coldblood/actions/runs/53158308496)), on one of GitHub's machines. Beside it, how many of the 511 pages of that chapter each reads right:

| Reader | Pages a second | Right of 511 |
|---|---:|---:|
| bloodstream, `minimal: true` | 2,508 | 363 |
| firecrawl-blood (Firecrawl) | 665 | 383 |
| **Coldblood** | 563 | 418 |
| **Coldblood, `--sharp`** | 434 | 425 |
| bleedability | 84 | 422 |
| Beautiful Soup, `get_text()` | 47 | 247 |
| LangChain, `Html2TextTransformer` | 37 | 253 |
| trafilatura, `favor_recall=True` | 31 | 401 |
| html2text | 30 | 251 |
| MarkItDown (Microsoft) | 15 | 251 |
| Docling (IBM) | 6.2 | 306 |
| Crawl4AI, `fit_markdown` | 6.0 | 346 |
| Unstructured | 4.7 | 325 |
| Readability (Mozilla, Firefox's reader) with Turndown | 4.0 | 387 |
| Defuddle (Obsidian) | 3.7 | 409 |
| pandoc, without raw HTML | 3.5 | 324 |

The page of this project reads the same twelve on the cores of your own machine and tells you the number.

## Bringing a whole website home

**The race runs in the open.** The workflow [race of the crawlers](https://github.com/0motionguy/coldblood/actions/workflows/race-crawl.yml) puts the documentation of Python 3.15 into a box that has no way to the internet and lets every answer take 50 ms, like one from a server not far away. Each crawler gets a box of its own beside it, begins at the front page, follows the links and hands over what it hands over. The whole program counts, from its start to its end. Links lead to 575 pages; 518 of them contain a sentence that no other page has, and that sentence tells whether the page arrived. [The run](https://github.com/0motionguy/coldblood/actions/runs/53158317145) of 1 January 2027, the middle of three rounds, in each of which the order is turned:

| Crawler | Version | Hands over | As it comes | Requests at once then | At most 16 at once | Pages | Right of 518 | Processor time | Memory |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| [Spider](https://github.com/spider-rs/spider) | 2.55.2 | HTML | 2.2 s | 20 |  | 575 | 515 | 1.9 s | 163 MB |
| **Coldblood** | 0.4.0 | Markdown | 2.6 s | 16 | 2.6 s | 576 | 515 | 4.4 s | 322 MB |
| [Firecrawl](https://github.com/firecrawl/firecrawl-blood), `fcb crawl` | 0.6.0 | Markdown | 4.0 s | 8 | 2.1 s | 575 | 512 | 1.0 s | 40 MB |
| [Katana](https://github.com/projectdiscovery/katana) (ProjectDiscovery) | 1.9.0 | HTML | 5.0 s | 10 | 4.3 s | 576 | 515 | 10.6 s | 170 MB |
| [Scrapy](https://github.com/scrapy/scrapy) (Zyte) | 2.20.0 | HTML | 33 s | 8 | 35 s | 575 | 515 | 25.5 s | 187 MB |
| [Colly](https://github.com/gocolly/colly) | 2.3.0 | HTML | 35 s | 1 | 3.9 s | 574 | 514 | 8.6 s | 194 MB |
| wget, recursive | 1.25 | HTML | 41 s | 1 |  | 575 | 515 | 9.6 s | 13 MB |
| Scrapy with html2text | 2.20.0 | Markdown | 57 s | 8 | 58 s | 575 | 515 | 47.9 s | 186 MB |
| [Crawlee](https://github.com/apify/crawlee) (Apify) | 4.0.2 | HTML | 61 s | 10 | 61 s | 575 | 515 | 25.8 s | 1,159 MB |
| [Crawl4AI](https://github.com/unclecode/crawl4ai), without a browser | 0.9.7 | Markdown | 79 s | 5 | 65 s | 575 | 515 | 60.0 s | 502 MB |
| Crawl4AI, with its browser | 0.9.7 | Markdown | 226 s | 193 | 200 s | 574 | 514 | 462.6 s | 819 MB |

AMD EPYC 7763, three processors for the crawler and one for the website. On default settings Coldblood is the first of those that return clean text. Spider is quicker and returns the HTML. With 16 requests at a time for both, Firecrawl is quicker than Coldblood, which goes up to 16 by itself for as long as a site stays quick. What takes Scrapy with html2text and Crawl4AI their time is not the website but turning the pages into Markdown. Crawlee has its last page after half of its time and Crawl4AI with its browser after two thirds; both then wait for more before they end. Colly and wget ask for one page after the other as they come, and Katana does not look at robots.txt unless it is told to. Neither does Coldblood since 0.3.0: this run is its default, and `--robots` follows the file. So it brings one page more, the one that robots.txt closes here; its time holds that page. The run is one of version 0.4.0. Version 0.5.0 takes as long: fetched in turns on [five machines](https://github.com/0motionguy/coldblood/actions/runs/53239947427), the two differ by less than 3 % and bring the same pages.

To repeat it: press "Run workflow" in a fork of your own, or at home on Linux with Docker

```sh
npm run build && docker build -t race bench/race-crawl                                     # every crawler in one image, each at the version of the table
bash bench/race-crawl/race.sh <folder of the documentation> 3 rows.jsonl                   # python-3.15.0-docs-html.zip from python.org, unpacked
node bench/race-crawl/count.mjs rows.jsonl <folder of the documentation> race-crawl.json
node bench/race-crawl/page.mjs <address of the run> race-crawl.json && node bench/race-crawl/svg.mjs   # what the page plays back, and the moving picture in README.md
```

[`one.mjs`](race-crawl/one.mjs) says how each is called, and the files `with_*` beside it are the few lines that a crawler without a command of its own needs. Coldblood alone, on any computer: `node bench/crawl.mjs <folder of the documentation>`.

**Over a real line:** docs.python.org itself, 400 pages, five takes of each version in turns on one of GitHub's machines ([the run](https://github.com/0motionguy/coldblood/actions/runs/53119635819) of 1 January 2027, Intel Xeon 6973P-C):

| Coldblood | Quickest | Middle | Slowest |
|---|---:|---:|---:|
| 0.2.1 | 2.12 s | 2.20 s | 2.46 s |
| 0.2.0 | 2.20 s | 2.27 s | 2.67 s |
| 0.1.0 | 2.58 s | 2.66 s | 2.70 s |

The page plays the middle take back. At home the line decides: the same crawl has taken 3.5 s there, and at a busy hour 21 s. To repeat it: `npm run build && node bench/docs.mjs 3 crawl.json`; each take asks for 400 pages, so let it be few.

## Reading PDFs: olmOCR-bench

[olmOCR-bench](https://huggingface.co/datasets/allenai/olmOCR-bench) (Allen Institute for AI) puts questions to what a reader makes of a PDF page: does this sentence stand there, does this one come before that one, which cell is to the left of 17.3, and does the page's head stay out. Its counter is its own (`olmocr.bench.benchmark`, at commit f7cfe4c), and so is the mean of the parts.

**The race runs in the open.** The workflow [race of the PDF readers](https://github.com/0motionguy/coldblood/actions/workflows/race-pdf.yml) lets every reader read the same 256 pages, each on a machine of its own of GitHub's: four cores, no graphics card. Then the benchmark's own counter counts all of them. [The run](https://github.com/0motionguy/coldblood/actions/runs/53119749625) of 1 January 2027, in per cent of 1,059 questions answered right:

| Reader | Version | 236 pages with text | All 256 | Heads and feet | Small text | Columns | Tables | A page with text takes |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| MinerU (OpenDataLab) | 4.5.8 | 85.4 | 84.9 | 95.1 | 83.3 | 81.7 | 81.6 | 3.2 s |
| **Coldblood** | 0.2.1 | 80.0 | 77.9 | 72.1 | 83.3 | 82.1 | 82.4 | 40 ms |
| Marker (Datalab) | 2.2.1 | 78.5 | 76.4 | 92.3 | 66.7 | 81.1 | 73.8 | 497 ms |
| bloodparse | 0.2.0 | 73.0 | 66.3 | 50.2 | 83.3 | 79.7 | 78.7 | 115 ms |
| pdfblood | 0.7.1 | 63.6 | 53.9 | 26.3 | 68.3 | 86.0 | 73.8 | 6 ms |
| PyMuPDF4LLM | 2.3 | 57.1 | 49.7 | 29.6 | 48.3 | 77.4 | 72.9 | 330 ms |
| Docling (IBM) | 2.159.2 | 48.8 | 46.2 | 96.4 | 11.7 | 47.5 | 39.8 | 1.6 s |
| pypdfium2 | 5.16.1 | 45.7 | 37.0 | 34.4 | 71.7 | 76.7 | 0 | 9 ms |
| pypdf | 7.4.2 | 43.7 | 35.1 | 35.6 | 71.7 | 67.4 | 0 | 24 ms |
| pdfminer.six | 20260107 | 38.6 | 31.4 | 29.1 | 60.0 | 65.1 | 0 | 61 ms |
| MarkItDown (Microsoft) | 0.1.10 | 34.2 | 29.6 | 32.4 | 36.7 | 50.5 | 17.3 | 208 ms |
| pdfplumber | 0.11.11 | 15.4 | 14.3 | 35.2 | 11.7 | 14.6 | 0 | 63 ms |

None of these 256 pages has been opened by anybody of this project ([the list](race/unseen-pdfs.txt)); of the four parts of the benchmark that are not mostly scans the other 491 are the ones our rules were made on. They were only counted, after each larger change: 54.0, 58.4, 60.1, 60.1, 73.9, 75.9, 76.1, 79.1, 79.5, 79.9, and now 80.0. 20 of them are pictures without a letter.

MinerU reads better, with neural networks that look at every page, and takes 80 times as long here. Coldblood looks only at pages that are pictures, 3.1 s each. Two of the 236 with text are scans with a line stamped on them and are looked at as well, 1 and 4 s; the other 234 take 20 ms each, and 40 ms is the mean of all. Where a program is started anew for each page, its time holds that start. The answers are the same in every run; the times are not, for GitHub hands out machines of several kinds: the same reader has taken twice as long in another run.

To repeat it: press "Run workflow" in a fork of your own, or at home

```sh
pip install huggingface_hub numpy "olmocr[bench] @ git+https://github.com/allenai/olmocr@f7cfe4c"      # with Python 3.12
python bench/race/pdf_set.py olm                                                                       # the pages and their questions
npm run build && node bench/pdf.mjs olm/bench_data                                                     # Coldblood; the others: python bench/race/pdfs.py <reader> olm/bench_data
python -m olmocr.bench.benchmark --dir olm/bench_data --candidate coldblood --skip_baseline
```

[bloodparse](https://github.com/doug-andrade/bloodparse) (Apache 2.0) is the best of those without a network, so since 1 January 2027 its own reader is ours as well: without PDFium, which it takes for what that reader leaves, and sealed like the other engines. What Coldblood adds to it are page numbers, running heads and feet told by their words and by their place on the sheet (`engine/paper/heads.blood`, `band.blood`), italics, and heads of two lines. For the files and pages it leaves Coldblood has a second reader, [pdfsheaf](https://github.com/Hilani/pdfsheaf) with our own tables, and for pages that are pictures a third (`engine/eyes`). bloodparse's README says that 60 % of this benchmark's pages went into its rules, so some of these pages are among them.

Each is called as its README shows it, with its defaults for a computer without a graphics card ([`race/pdfs.py`](race/pdfs.py)): Marker in its fast mode, MinerU in its basic tier, the one with the small models. An answer without a single letter counts as empty: the counter finds every text in an answer that consists of one sign.

## What a website is built with

Sixty websites picked at random from the hosts of WCXB's development pages. Each front page was asked once, on 31 December 2026, and the same answer was given to all four programs in a box without a network:

| Program | Products it finds | Of those that two others agree on |
|---|---:|---:|
| **Coldblood**, the page alone | 789 | 276 of 312 |
| httpx 1.13.1, `-td` | 433 | 276 of 290 |
| webanalyze 0.4.6, with the open list of webappanalyzer | 278 | 238 of 370 |
| WhatWeb 0.6.4, `--aggression 1` | 119 | 100 of 394 |

All four together find 874, and [the page](https://coldblood.dev/#race) plays that back, website after website: Coldblood has 90 of a hundred of them, httpx 50, webanalyze 32, WhatWeb 14. With the public name records of the domain, which `coldblood autopsy` asks for as well, it is 1,233. Every finding says where it stands. Of those from the page alone 418 only Coldblood has: we picked forty of them at random and checked them by hand, and 39 are right. What it misses of the things two others agree on are above all names that follow from another finding ("Amazon Web Services" where it says CloudFront). Thirty-one of its findings come from signs that were added after a first look at this comparison; those were tried on 2,008 other pages for false ones. Two names of one thing count once; a header, or a language that only follows from another finding, counts for nobody. WhatWeb hung on one page and answered for 53 of the 60.

```sh
npm run build && node bench/stack.mjs record pages/ hosts.txt    # your own hosts, one a line
node bench/stack.mjs serve pages/ 80                             # in the box: every page under its own name
httpx -l urls.txt -td -json -duc > httpx.json                    # urls.txt: http://<host>/
webanalyze -hosts urls.txt -apps technologies.json -crawl 0 -output json > webanalyze.json
whatweb --input-file=urls.txt --log-json=whatweb.json --aggression 1
node bench/stack.mjs count pages/ httpx=httpx.json webanalyze=webanalyze.json whatweb=whatweb.json page=site/sample/race-stack.json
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

**The race runs in the open.** The workflow [race](https://github.com/0motionguy/coldblood/actions/workflows/race.yml) lets every reader read the same pages on one of GitHub's own machines, one reader after the other and one page after the other, and counts with the benchmark's formula. This is [the run](https://github.com/0motionguy/coldblood/actions/runs/53158308496) of 1 January 2027 (Intel Xeon Platinum 8370C, four of its cores, Node 22.24.0, Python 3.14.4):

| Reader | Version | F1 | Precision | Words kept | Right of 511 | All 511 in | Of the twelve pages a second |
|---|---|---:|---:|---:|---:|---:|---:|
| **Coldblood, `--sharp`** | 0.4.0 | 0.888 | 0.846 | 0.974 | 425 | 1.1 s | 434 |
| bleedability | 0.1.0 | 0.886 | 0.875 | 0.931 | 422 | 4.0 s | 84 |
| **Coldblood** | 0.4.0 | 0.881 | 0.833 | 0.979 | 418 | 0.87 s | 563 |
| trafilatura, `favor_recall=True` | 2.4.0 | 0.867 | 0.875 | 0.897 | 401 | 12 s | 31 |
| Defuddle (Obsidian) | 0.19.13 | 0.863 | 0.868 | 0.905 | 409 | 82 s | 3.7 |
| firecrawl-blood (Firecrawl) | 0.6.0 | 0.842 | 0.773 | 0.978 | 383 | 0.86 s | 665 |
| Readability (Mozilla, Firefox's reader) with Turndown | 0.6.0 | 0.837 | 0.878 | 0.852 | 387 | 78 s | 4.0 |
| bloodstream, `minimal: true` | 0.3.0 | 0.817 | 0.751 | 0.960 | 363 | 0.20 s | 2,508 |
| Crawl4AI, `fit_markdown` | 0.9.7 | 0.795 | 0.725 | 0.944 | 346 | 58 s | 6.0 |
| pandoc, without raw HTML | 3.9 | 0.785 | 0.701 | 0.976 | 324 | 81 s | 3.5 |
| Unstructured | 0.27.40 | 0.777 | 0.701 | 0.955 | 325 | 121 s | 4.7 |
| Docling (IBM) | 2.159.2 | 0.756 | 0.667 | 0.964 | 306 | 56 s | 6.2 |
| MarkItDown (Microsoft) | 0.1.10 | 0.721 | 0.611 | 0.988 | 251 | 28 s | 15 |
| LangChain, `Html2TextTransformer` | 0.4.2 | 0.720 | 0.610 | 0.986 | 253 | 11 s | 37 |
| html2text | 2025.4.15 | 0.719 | 0.609 | 0.986 | 251 | 13 s | 30 |
| Jina Reader, a cloud |  | 0.716 | 0.608 | 0.977 | 254 | 186 s |  |
| Beautiful Soup, `get_text()` | 4.15.0 | 0.714 | 0.612 | 0.963 | 247 | 8.8 s | 47 |

The seconds are for the reading alone, out of memory. The last column is one core over the twelve pages of the speed test, the best time of each. A cloud's time holds the way there and back. The seconds depend on the machine that GitHub hands out, and this one is a slower one: every reader that runs on it took longer than in [an earlier run](https://github.com/0motionguy/coldblood/actions/runs/53130514715), most of them by about a third, and got the same pages right. It is the machine and not the version: in turns on [five others](https://github.com/0motionguy/coldblood/actions/runs/53158326174), 0.4.0 and 0.3.0 differ by less than 3 %. Version 0.5.0 gives the same text as 0.4.0 on each of the 511 pages, in the same time to within 3 % ([five machines](https://github.com/0motionguy/coldblood/actions/runs/53239942118)). On those five Coldblood read between 746 and 952 of the twelve pages a second, firecrawl-blood between 785 and 966. The last ones in the table turn the whole page into text and do not choose, so they keep nearly every word and much else. The bar of 0.8 was fixed before the count.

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
