# Coldblood

![A stream of blood, cut by a blade of light, comes out of it as ice with rows of data in it: scrape in cold blood](site/card.jpg)

Scrape in cold blood. It cuts web pages, PDFs and Office files down to clean Markdown, crawls whole sites and dissects what they are built with, on your own machine. No key, no account, no Python, no Docker. It needs Node.js 22.11 or newer.

<!-- speed -->

**764 web pages a second on one core**: more than ten times as many as Beautiful Soup, 41 times as many as Microsoft's MarkItDown, 146 times as many as Firefox's Readability, [in the same run](https://github.com/0motionguy/coldblood/actions/runs/53130514715). It is written in Blood.

<!-- /speed -->

```sh
npx coldblood https://www.cisa.gov/known-exploited-vulnerabilities-catalog
```

```
# Known Exploited Vulnerabilities Catalog
...
Showing 1 to 20 of 1882 results

PaperCut | MF

### [CVE-2026-160619](https://www.cve.org/CVERecord?id=CVE-2026-160619)

PaperCut MF Deserialization of Untrusted Data Vulnerability: PaperCut MF contains a deserialization of untrusted ...

- Known To Be Used in Ransomware Campaigns? **Unknown**
- Forensic triage required per BOD 26-04: **Yes**

- Date Added: 2026-12-30
- Due Date: 2027-01-02
...
```

288 KB of HTML, 25 KB of text, in 5 ms.

<!-- glance -->
## At a glance

[![A moving picture: nine crawlers, run in eleven ways, bring the same website home at true speed. Coldblood has all 575 pages as clean text after 2.4 s](site/race.svg)](https://coldblood.dev/#race)

| The same work, in the same run | Coldblood | The others |
|---|---|---|
| 511 web pages: [how many it reads right](https://github.com/0motionguy/coldblood/tree/main/bench#reading-right-wcxb) | **425** (`--sharp`) | bleedability 422 · Defuddle 409 · trafilatura 401 · Readability (Firefox) 387 · Firecrawl 383 |
| and all 511 take | **0.96 s** | bleedability 3.1 s · Defuddle 63 s · trafilatura 9.3 s · Readability (Firefox) 59 s · Firecrawl 0.64 s |
| [A website of 575 pages](https://github.com/0motionguy/coldblood/tree/main/bench#bringing-a-whole-website-home), home as clean text | **2.4 s** | Firecrawl 3.9 s · Scrapy with html2text 38 s · Crawl4AI 61 s |
| [What 60 websites are built with](https://github.com/0motionguy/coldblood/tree/main/bench#what-a-website-is-built-with) | **789 products** | httpx 433 · webanalyze 278 · WhatWeb 119 |
| [A PDF page](https://github.com/0motionguy/coldblood/tree/main/bench#reading-pdfs-olmocr-bench) nobody here had seen | **40 ms**, 80.0 % right | MinerU 3.2 s, 85.4 % · Marker 497 ms, 78.5 % · Docling 1.6 s, 48.8 % |

Where somebody else is ahead: bloodstream reads faster and loses more, Firecrawl takes 0.64 s for the 511 pages and reads 42 fewer of them right, and is quicker on the website at 16 requests at once (2.1 s against 2.3 s), Spider has the website after 2.1 s but as raw HTML, MinerU reads PDFs better. [coldblood.dev](https://coldblood.dev/#race) plays three of these races back, page by page.

## Why Blood

[Blood](https://blood-lang.org) is a young language that compiles to machine code and to WebAssembly. Two things come out of that here:

- **It is fast.** One core turns 764 web pages of 155 KB into Markdown in a second, 578 with `--sharp`. On the same core and the same pages Beautiful Soup does 72, Microsoft's MarkItDown 18 and Firefox's Readability 5. The four quickest of the sixteen readers in the race are all written in Blood.
- **It is sealed.** Whoever reads a stranger's page reads a stranger's bytes. Each of the nine engines is a WebAssembly file that asks its host for nothing: no file, no network, no clock. A hostile page can spoil its own text, and that is all it can reach. `npx coldblood proof` prints the empty list.

Blood reads the pages, the PDFs, the scans and the Office files, finds the technologies and speaks with your agent. TypeScript asks the network, steers the browser and writes the files. There is nothing else: no dependency, no Python, no service.
<!-- /glance -->

## How fast

One core of a Ryzen 9 5950X, best of seven runs, without the time it takes to fetch the page:

| Page | In | Out | |
|---|---:|---:|---:|
| CISA, exploited vulnerabilities | 288 KB | 25 KB | 5 ms |
| arXiv, a day of AI papers | 1,177 KB | 861 KB | 19 ms |
| NIST FIPS 203, a PDF of 56 pages | 1,252 KB | 124 KB | 64 ms |
| Wikipedia, every Nvidia card | 3,634 KB | 804 KB | 61 ms |

**A whole website:** docs.python.org itself, 400 pages, in 2.2 s from [one of GitHub's machines](https://github.com/0motionguy/coldblood/actions/runs/53119635819). And beside others, [in the open](https://github.com/0motionguy/coldblood/actions/runs/53134846277) on one of GitHub's own machines: a copy of Python's documentation, 575 pages, 50 ms an answer, each crawler alone in a box, from the start of the program to its end. 518 pages hold a sentence that stands nowhere else, and by it each page is known again.

| Crawler | Hands over | As it comes | At most 16 at once | Right of 518 |
|---|---|---:|---:|---:|
| Spider | HTML | 2.1 s |  | 515 |
| **Coldblood** | Markdown | 2.4 s | 2.3 s | 515 |
| Firecrawl, `fcb crawl` | Markdown | 3.9 s | 2.1 s | 512 |
| Katana (ProjectDiscovery) | HTML | 4.5 s | 3.6 s | 515 |
| Scrapy (Zyte) | HTML | 22 s | 23 s | 515 |
| Colly | HTML | 34 s | 3.1 s | 514 |
| Scrapy with html2text | Markdown | 38 s | 38 s | 515 |
| wget, recursive | HTML | 40 s |  | 515 |
| Crawlee (Apify) | HTML | 59 s | 59 s | 515 |
| Crawl4AI, without a browser | Markdown | 61 s | 48 s | 515 |
| Crawl4AI, with its browser | Markdown | 190 s | 165 s | 514 |

Of those that hand over clean text, Coldblood is the first as they come, and Firecrawl's with 16 requests at once. [bench/](bench/#bringing-a-whole-website-home) has their processor time and memory as well.

## How well

The public benchmark [WCXB](https://github.com/Murrough-Foley/web-content-extraction-benchmark), its 511 test pages, its own formula: how much of the content is found and how little else (F1). Readers that write Markdown:

| Reader | F1 | Pages with 0.8 or more | All 511 in |
|---|---:|---:|---:|
| **Coldblood, `--sharp`** | 0.888 | 425 | 0.96 s |
| bleedability | 0.886 | 422 | 3.1 s |
| **Coldblood** | 0.881 | 418 | 0.65 s |
| trafilatura | 0.867 | 401 | 9.3 s |
| Defuddle (Obsidian) | 0.863 | 409 | 63 s |
| firecrawl-blood (Firecrawl) | 0.842 | 383 | 0.64 s |
| Readability (Mozilla, Firefox's reader) | 0.837 | 387 | 59 s |
| bloodstream | 0.817 | 363 | 0.14 s |
| Crawl4AI | 0.795 | 346 | 42 s |
| Docling (IBM) | 0.756 | 306 | 39 s |
| MarkItDown (Microsoft) | 0.721 | 251 | 23 s |
| LangChain | 0.720 | 253 | 8.6 s |
| Beautiful Soup | 0.714 | 247 | 5.9 s |
| Jina Reader, a cloud | 0.712 | 253 | 189 s |

With the pages drawn anew two thousand times, `--sharp` is ahead of trafilatura and Defuddle in more than 99 of a hundred draws and of all below them in every one. With bleedability it is level (60 to 40); Coldblood as it comes is a little behind that one (24 to 76). As plain text, without Markdown, rs-trafilatura reaches 0.891.

The race runs in the open: [the run](https://github.com/0motionguy/coldblood/actions/runs/53130514715) on one of GitHub's own machines, each reader alone, one page after the other, out of memory. Anyone can start it again. [bench/](bench/) says how each reader was called, and holds the other races: PDFs, whole websites, what a site is built with, its addresses for data.

**PDFs:** the public benchmark [olmOCR-bench](https://huggingface.co/datasets/allenai/olmOCR-bench) asks whether a text is there, in the right order, with its tables, and whether the running heads stay out. These are 256 of its 1,403 pages that nobody here has looked at, 20 of them scans, from its parts on heads and feet, small print, columns and tables (formulas and old scans are left out), in per cent of 1,059 questions answered right. [The run](https://github.com/0motionguy/coldblood/actions/runs/53119749625) is in the open as well:

| Reader | 236 pages with text | All 256, scans too | A page with text takes |
|---|---:|---:|---:|
| MinerU (OpenDataLab) | 85.4 | 84.9 | 3.2 s |
| **Coldblood** | 80.0 | 77.9 | 40 ms |
| Marker (Datalab) | 78.5 | 76.4 | 497 ms |
| bloodparse | 73.0 | 66.3 | 115 ms |
| pdfblood | 63.6 | 53.9 | 6 ms |
| PyMuPDF4LLM | 57.1 | 49.7 | 330 ms |
| Docling (IBM) | 48.8 | 46.2 | 1.6 s |
| pypdfium2 | 45.7 | 37.0 | 9 ms |
| pypdf | 43.7 | 35.1 | 24 ms |
| pdfminer.six | 38.6 | 31.4 | 61 ms |
| MarkItDown (Microsoft) | 34.2 | 29.6 | 208 ms |
| pdfplumber | 15.4 | 14.3 | 63 ms |

MinerU and Marker look at every page with neural networks. Coldblood does that only with pages that are pictures, two of these 236 among them: scans with a line stamped on them. The others take it 20 ms. Its readers are bloodparse's own, sealed and without its big companion PDFium, a second one for the files and pages that the first one leaves and for price lists, and a third for scans and pictures. Tables come as tables, formulas as LaTeX between dollar signs, quotes and dashes as the document has them.

**What a website is built with:** the front pages of sixty websites drawn by lot, the same recorded answer for every program. How many products each names, over all sixty:

| Program | Products named |
|---|---:|
| **Coldblood**, the page alone | 789 |
| **Coldblood**, with the public records of the domain | 1,233 |
| httpx | 433 |
| webanalyze | 278 |
| WhatWeb | 119 |

Of forty findings that only Coldblood has, drawn by lot and looked up by hand, 39 were right.

## Use it

```sh
coldblood https://example.com                 # a page
coldblood report.pdf table.xlsx talk.pptx      # files: also Word, OpenDocument, RTF, EPUB, CSV, saved pages
coldblood crawl https://example.com --max 200 --out pages/
coldblood autopsy stripe.com                  # what it is built with, and what its domain gives away
coldblood drill discord.com/login --live      # deeper: its data doors, WebSockets, libraries, routes, caching
coldblood contacts https://example.com        # who stands behind it: mail, phone, address, profiles, people
coldblood do quotes.toscrape.com/scroll "How many quotes by Albert Einstein does the whole list hold?"
coldblood proof                               # what the sealed part could reach: nothing
```

A crawl starts at the URL you give it. When you start at the site root, it looks for `/sitemap.xml` and `/sitemap_index.xml` and asks for sitemap locations in `robots.txt` alongside them. It waits for late hints only if the standard maps yield no addresses. To follow the site’s rules and crawl delay, add `--robots` to `coldblood crawl` or pass `robots: true` to `crawl()` or `crawl_site`.

With `--attachments`, a page lists linked files, embedded documents and images in its main text and figures. A PDF without a file ending, as on arXiv, is known by its URL or the words of its link. For example, `coldblood crawl https://example.org/reports --attachments --max 10 --json` follows those files on the same site within the crawl's page, path and depth limits. Reading a picture for text can take several seconds. Use `attachments: true` with `read`, `crawl`, `read_page` or `crawl_site`. Each page lists up to 64 files it found in `attachments`. Only files read have a result of their own.

### Deeper: `drill`

The autopsy looks at the page. The drill also reads the programs the page loads, and says what they talk to, each finding with the file and the words where it stands. A piece of what it says about `discord.com/login`:

```
  open lines  WebSocket  wss://gateway.discord.gg              the page: WAY_ENDPOINT":"wss://gateway.discord.gg"
              WebSocket  wss://remote-auth-gateway.discord.gg  the page: UTH_ENDPOINT":"wss://remote-auth-gateway.discord.gg"
  runs with   WebAssembly  libdiscore-wasm-fetch.bc69c9e0d6940d84.…: ion(e){return WebAssembly.instantiate(e,n)}
              web workers  619666.09dd54383afdd816.js: let n=new Worker(t);return new iI(n)
  loading     HTTP/2, offers HTTP/3, TLSv1.3 by Google Trust Services until 2027-02-23, page 67 KB as 13 KB (br), 312 programs named
  heaviest    619666.09dd54383afdd816.js 343 KB, 40715.b38a501065648eae.js 43 KB; 59 name a source map
  keeping     page: private; at the edge: HIT; 60 of 60 programs for a month or longer
  says        robots.txt, 9 sitemaps, security.txt
```

- **Data doors**: the addresses a program asks for data, with GET or POST where the program says it, names of GraphQL questions and of functions on the server. And what the site hands out by itself: its feeds, its API, the page as JSON (17 of 60 front pages drawn by lot say where) or as Markdown.
- **Open lines**: WebSockets, streams of events, and the services that keep them.
- **What it carries and runs with**: libraries that write their own version, workers, WebAssembly, WebGL, IndexedDB, passkeys, tools for agents (WebMCP).
- **How it loads and what is kept**: protocol, packing, the heaviest programs, what may stay in the browser and for how long.
- **What it says to programs like yours**: llms.txt, an API catalog, the card of an MCP server, and which AI programs its robots.txt turns away.

`--live` also opens the page in the browser you have and listens: which doors it really asks, the names of the fields that come back (never what stands in them), how many messages a line brings, how long until the first words stand there. `--twice` opens it a second time and says what the cache saved. It asks for what the page itself loads and for five files that stand there for visitors like it; an address it finds is never tried, and what looks like a key is not told.

It reads the programs with an engine of its own in Blood: the 738 programs of 15 well-known websites, 60 MB, in 0.28 seconds on one core.

A page that is empty until its scripts ran is opened in the Chrome, Edge, Brave or Chromium you already have, without a window and with a profile that is thrown away. `--no-browser` forbids it.

### It uses a page: `open_page` and `use_page` for agents, `do` for you

Much of the web only shows after a click: a tab, a filter, a search, the next page of a list. Coldblood opens such a page in the browser you have and tells it in words, every control with a number:

```
# Our prices
[31 tab "Monthly" chosen] [32 tab "Yearly"]
Plan | Price
Starter | $9
Pro | $29
```

**Your agent steers it itself.** `open_page` gives it the page like this. `use_page` takes up to five steps in one go, `press 32`, `type 5 blue shoes`, `key Enter`, `choose 7 Price`, `scroll down`, `find Starter`, `rows 80 Price`, and gives back what was done, only what is new on the page, and the address the new data came from. There is no second model in between and no key.

**Without an agent** `do` asks a model that you name: one on your own computer (Ollama) or any other that speaks the common chat form.

```sh
export COLDBLOOD_MODEL=...        # its name; also COLDBLOOD_MODEL_URL and COLDBLOOD_MODEL_KEY when it is not Ollama on this computer
coldblood do scrapethissite.com/pages "Open the page about Oscar winning films, show 2012, and give me the three with the most awards" --want '[{ "title": text, "awards": number }]'
```

The answer comes as data, and every value in it is looked for on the pages that were seen: what stood on none of them is named. `--recipe <file>` keeps the steps of a task that worked. The next time it begins with them and the model only reads the answer; when the website has changed, it goes on from there.

It never signs in, buys, sends a message, writes anybody's details or leaves the website it was given, whoever steers it. That is judged before every step, by what a control is (the form it stands in, what its fields ask for, where it leads) and by its words in sixteen languages. It is care and no wall; what protects you is that this browser has no name, no login and no cookies of yours.

### RSS and Atom

Give a feed URL to `coldblood`, `read(url)` or `read_page`. Each entry keeps its source link, date and author when supplied. The reader prefers the entry's content and labels summaries. A feed may hold only the newest entries. Reading it makes no requests for the articles. To follow their links on the same site, start a crawl at the feed URL.

With `--attachments` or `attachments: true`, a feed also lists files such as podcast episodes in `attachments`, labeled by entry title. Coldblood checks the first 256 RSS or Atom enclosures and lists up to 64 distinct HTTP or HTTPS addresses. Crawls leave these files alone.

### Public posts

X previews show the text of short posts and may cut long ones short. Reddit previews show the title, author and community. Neither includes replies.

Try `coldblood https://x.com/jack/status/20`. If the page returns only an empty script shell, the reader asks X for its public preview. Use `coldblood <post-url> --embed --json` to request just the preview from X or Reddit. In code use `read(url, { embed: true })`. In an agent call `read_page` with `embed: true`. The result has `via: "embed"` and explains the limits in `notes`. To turn automatic previews off, pass `embed: false`.

This works on individual public post links. A refusal, login redirect or missing post ends the read. Crawls do not request previews.

### In your agent

```sh
npm install -g coldblood
coldblood connect
```

`connect` finds the agents on your computer, shows what it would do, and asks before it does it. It knows Claude Code, Codex, Cursor, VS Code, Claude Desktop, Gemini CLI, Antigravity, Windsurf, Devin, Kiro, Zed, Copilot CLI, OpenCode, Kilo Code, Cline, Amp, Droid, Junie, Kimi Code, Pi, OpenClaw and LM Studio. Eight of them were started with what it writes, and all eight connected: Claude Code, Codex, Gemini CLI, OpenCode, Kilo Code, Droid, Pi and OpenClaw. Seven of them also listed its tools; Gemini CLI did not ask for them. Into a settings file it writes its own entry and changes nothing else; the file as it was stays beside it. An entry you made yourself is left alone. `coldblood connect cursor codex` does it for these two, and `coldblood disconnect` takes it out again.

Installed like this it answers an agent after 0.1 seconds and takes about 30 MB while it waits. Through `npx` each session takes 2 seconds and 133 MB (Windows 11, Node 24.5). To try it without installing anything:

| | |
|---|---|
| Claude Code | `claude mcp add coldblood -- npx -y coldblood mcp` |
| Codex | `codex mcp add coldblood -- npx -y coldblood mcp` |
| One click | [Cursor](https://cursor.com/install-mcp?name=coldblood&config=eyJjb21tYW5kIjoibnB4IiwiYXJncyI6WyIteSIsImNvbGRibG9vZCIsIm1jcCJdfQ%3D%3D) · [VS Code](https://vscode.dev/redirect/mcp/install?name=coldblood&config=%7B%22command%22%3A%22npx%22%2C%22args%22%3A%5B%22-y%22%2C%22coldblood%22%2C%22mcp%22%5D%7D) · [Kiro](https://kiro.dev/launch/mcp/add?name=coldblood&config=%7B%22command%22%3A%22npx%22%2C%22args%22%3A%5B%22-y%22%2C%22coldblood%22%2C%22mcp%22%5D%7D) · [LM Studio](https://lmstudio.ai/install-mcp?name=coldblood&config=eyJjb21tYW5kIjoibnB4IiwiYXJncyI6WyIteSIsImNvbGRibG9vZCIsIm1jcCJdfQ%3D%3D) |
| Any other | `{ "mcpServers": { "coldblood": { "command": "npx", "args": ["-y", "coldblood", "mcp"] } } }` |
| Claude Desktop, with a double click | the `.mcpb` file of the [newest release](https://github.com/0motionguy/coldblood/releases/latest) |
| As a Claude Code plugin | `claude plugin marketplace add 0motionguy/coldblood`, then `claude plugin install coldblood@coldblood` |
| As a skill, for agents that use a shell | `npx skills add 0motionguy/coldblood` |

Seven tools: `read_page`, `crawl_site`, `inspect_site`, `drill_site`, `find_contacts`, `open_page`, `use_page`. They read public web addresses and nothing else: no files of yours, and no address inside your network unless you start it with `--private`.

It speaks the [MCP standard](https://modelcontextprotocol.io/specification/2026-07-28) of 28 July 2026 and the four versions before it. A long crawl reaches the agent in parts that fit into its window, the first one after 40 seconds at the latest, and goes on reading meanwhile. What a site is built with and who stands behind it come as text and as typed data.

### In your code

```js
import { read, crawl, autopsy, drill, contacts, task, readPage, readPdf } from "coldblood";

const page = await read("https://example.com");   // { title, markdown, links, meta, data, status, via, notes }
const text = readPdf(bytes).text;                  // bytes in, text out, no network
```

In a browser or an edge worker, where there is no Node, hand over the engines yourself, each one that you use:

```js
import { useEngines, readPage, readPdf } from "coldblood/web";
const engine = (name) => WebAssembly.compileStreaming(fetch(`/${name}.wasm`)); // unpacked from wasm/ in the package
useEngines({ page: await engine("page"), paper: await engine("paper"), pdf: await engine("pdf") }); // a PDF has two readers
```

## Manners

Coldblood identifies itself. A crawl ignores `robots.txt` rules and delays by default. Use `--robots` to follow them. If a site asks for fewer requests, the crawler waits up to a minute, retries once and stops if the site asks again. It passes no login and solves no captcha.

It says what an answer is worth. Scans and pictures are read in printed Latin letters, and a text that was read off a picture comes with that remark, for a figure on it may be wrong. A very long PDF is read as far as the time allows, with the number of pages that are in the answer.

It counts nothing and sends nothing home; [PRIVACY.md](PRIVACY.md) says what leaves your computer, to whom, and why.

## Do not take our word for it

There are nine engines, each a file of its own: one reads pages, two read PDFs (where the first does not understand a page in full, or takes its words apart, the second one's page is told), one reads scans and pictures, one reads Office files and books, one knows websites (what they are built with, who stands behind them, their `robots.txt` and sitemaps), one finds the doors in their programs, one judges what is content, and one speaks with your agent. `coldblood proof` takes them out of the package you installed and prints what they ask their host for. The answer is an empty list; that is a property of a WebAssembly file, not a promise. A counter built into each file ends it after a fixed amount of work, and its memory has a ceiling, so a page made to hang a reader does not hang this one.

They are built from the sources in `engine/`, and a check on GitHub builds them anew with every change and holds them against the ones in the package:

```sh
for name in page paper pdf eyes office site places judge mcp; do docker build -f engine/$name/Dockerfile -o wasm engine; done
```

## Whose work is in it

The page engine stands on [Blood Browser](https://github.com/context-dot-dev/blood-browser) (MIT) and on the word lists of [Defuddle](https://github.com/kepano/defuddle) (MIT), the engines for PDFs are the reader of [bloodparse](https://github.com/doug-andrade/bloodparse) (Apache 2.0) and [pdfsheaf](https://github.com/Hilani/pdfsheaf) (BSD 3-Clause), and the one for Office files is that part of bloodparse. [NOTICES.md](NOTICES.md) says what is theirs and what is ours. Coldblood itself is MIT.
