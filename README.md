# Coldblood

![A stream of blood, cut by a blade of light, comes out of it as ice with rows of data in it: scrape in cold blood](site/card.jpg)

[![Awesome Blood](https://img.shields.io/badge/Awesome-Blood-7a1f2b)](https://ngmisl.github.io/awesome-blood/) [![Blood 0.0.30: passes check](https://raw.githubusercontent.com/conorbronsdon/awesome-blood/main/badges/0motionguy/coldblood.svg)](https://exploreblood.com/projects/0motionguy/coldblood/)

Scrape in cold blood. It cuts web pages, PDFs and Office files down to clean Markdown, crawls whole sites and dissects what they are built with, on your own machine. No key, no account, no bill, no Python, no Docker. It needs Node.js 22.11 or newer.

<!-- speed -->

**511 real web pages in 0.87 s, on one core**, and 418 of them read right. That is ten times as fast as Beautiful Soup, 31 times as fast as Microsoft's MarkItDown and 89 times as fast as Firefox's Readability, [all in the same public run](https://github.com/0motionguy/coldblood/actions/runs/53158308496). In that run only firecrawl-blood and bloodstream are faster, and both get fewer pages right. All three are written in [Blood](https://blood-lang.org).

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

<a href="https://coldblood.dev/#race"><picture><source media="(max-width: 600px)" srcset="site/race-phone.svg"><img src="site/race.svg" alt="A moving picture: nine crawlers in eleven setups fetch the same website in real time. Coldblood has all 575 pages as clean text after 2.6 s"></picture></a>

| The same work, in the same run | Coldblood | The others |
|---|---|---|
| 511 web pages: [how many it gets right](https://github.com/0motionguy/coldblood/tree/main/bench#reading-right-wcxb) | **425** (`--sharp`) | bleedability 422 · Defuddle 409 · trafilatura 401 · Readability (Firefox) 387 · Firecrawl 383 |
| Time for all 511, `--sharp` | **1.1 s** | bleedability 4.0 s · Defuddle 82 s · trafilatura 12 s · Readability (Firefox) 78 s · Firecrawl 0.86 s |
| [A website of 575 pages](https://github.com/0motionguy/coldblood/tree/main/bench#bringing-a-whole-website-home), crawled into clean text | **2.6 s** | Firecrawl 4.0 s · Scrapy with html2text 57 s · Crawl4AI 79 s |
| [What 60 websites are built with](https://github.com/0motionguy/coldblood/tree/main/bench#what-a-website-is-built-with) | **789 products** | httpx 433 · webanalyze 278 · WhatWeb 119 |
| [One PDF page](https://github.com/0motionguy/coldblood/tree/main/bench#reading-pdfs-olmocr-bench), from a set we never looked at | **40 ms**, 80.0 % right | MinerU 3.2 s, 85.4 % · Marker 497 ms, 78.5 % · Docling 1.6 s, 48.8 % |

**Where others are ahead:** bloodstream is faster but gets fewer pages right. Firecrawl needs 0.86 s for the 511 pages and gets 42 fewer of them right; with up to 16 requests at once, as many as Coldblood sends by default, it also crawls the website faster (2.1 s against 2.6 s). Spider has the website after 2.2 s, but as raw HTML. MinerU reads PDFs better. [coldblood.dev](https://coldblood.dev/#race) replays three of these races, page by page.

## Why Blood

[Blood](https://blood-lang.org) is a young language that compiles to machine code and to WebAssembly. For a scraper that pays off twice:

- **It is fast.** One core turns 563 web pages of 155 KB into Markdown every second, 434 with `--sharp` (twelve pages, the best time of each). On the same core and the same pages Beautiful Soup does 47, Microsoft's MarkItDown 15 and Firefox's Readability 4. The four fastest of the sixteen readers in the race, bloodstream, firecrawl-blood, Coldblood and bleedability, are all written in Blood.
- **It is sealed.** A scraper feeds on pages from strangers. Each of the nine engines is a WebAssembly file that asks its host for nothing: no files, no network, no clock. A hostile page can garble its own text, and that is all it can reach. `npx coldblood proof` prints the empty list.

Blood reads the pages, PDFs, scans and Office files, identifies the technologies and talks to your agent. TypeScript makes the requests, drives the browser and writes the files. That is all there is: no dependencies, no Python, no service.
<!-- /glance -->

## How fast

One core of a Ryzen 9 5950X, best of seven runs, not counting the download:

| Page | In | Out | |
|---|---:|---:|---:|
| CISA, exploited vulnerabilities | 288 KB | 25 KB | 5 ms |
| arXiv, a day of AI papers | 1,177 KB | 861 KB | 19 ms |
| NIST FIPS 203, a PDF of 56 pages | 1,252 KB | 124 KB | 64 ms |
| Wikipedia, every Nvidia card | 3,634 KB | 804 KB | 61 ms |

**A whole website:** 400 pages of the live docs.python.org in 2.2 s, from [one of GitHub's machines](https://github.com/0motionguy/coldblood/actions/runs/53119635819). Against other crawlers, in [a public run](https://github.com/0motionguy/coldblood/actions/runs/53158317145) on one of GitHub's machines: a copy of Python's documentation, 575 pages, every answer delayed by 50 ms, each crawler alone in its own container, timed from start to exit. To tell whether a page really arrived, we look for a sentence that no other page contains; 518 of the pages have one.

| Crawler | Output | Default settings | Requests at once by default | Up to 16 at once | Arrived, of 518 |
|---|---|---:|---:|---:|---:|
| Spider | HTML | 2.2 s | 20 |  | 515 |
| **Coldblood** | Markdown | 2.6 s | 16 | 2.6 s | 515 |
| Firecrawl, `fcb crawl` | Markdown | 4.0 s | 8 | 2.1 s | 512 |
| Katana (ProjectDiscovery) | HTML | 5.0 s | 10 | 4.3 s | 515 |
| Scrapy (Zyte) | HTML | 33 s | 8 | 35 s | 515 |
| Colly | HTML | 35 s | 1 | 3.9 s | 514 |
| wget, recursive | HTML | 41 s | 1 |  | 515 |
| Scrapy with html2text | Markdown | 57 s | 8 | 58 s | 515 |
| Crawlee (Apify) | HTML | 61 s | 10 | 61 s | 515 |
| Crawl4AI, without a browser | Markdown | 79 s | 5 | 65 s | 515 |
| Crawl4AI, with its browser | Markdown | 226 s | 193 | 200 s | 514 |

Among the crawlers that return clean text, Coldblood finishes first on default settings, where it sends twice as many requests at once as Firecrawl. With up to 16 each, Firecrawl finishes first. CPU time and memory are in [bench/](bench/#bringing-a-whole-website-home).

## How well

The 511 test pages of the public benchmark [WCXB](https://github.com/Murrough-Foley/web-content-extraction-benchmark), scored with its own formula, F1: how much of the content a reader keeps, and how little else. Readers that produce Markdown:

| Reader | F1 | Pages at 0.8 or more | All 511 pages in |
|---|---:|---:|---:|
| **Coldblood, `--sharp`** | 0.888 | 425 | 1.1 s |
| bleedability | 0.886 | 422 | 4.0 s |
| **Coldblood** | 0.881 | 418 | 0.87 s |
| trafilatura | 0.867 | 401 | 12 s |
| Defuddle (Obsidian) | 0.863 | 409 | 82 s |
| firecrawl-blood (Firecrawl) | 0.842 | 383 | 0.86 s |
| Readability (Mozilla, Firefox's reader) | 0.837 | 387 | 78 s |
| bloodstream | 0.817 | 363 | 0.20 s |
| Crawl4AI | 0.795 | 346 | 58 s |
| Docling (IBM) | 0.756 | 306 | 56 s |
| MarkItDown (Microsoft) | 0.721 | 251 | 28 s |
| LangChain | 0.720 | 253 | 11 s |
| Jina Reader, a cloud | 0.716 | 254 | 186 s |
| Beautiful Soup | 0.714 | 247 | 8.8 s |

How much of this is luck? We resampled the pages two thousand times: `--sharp` beats trafilatura and Defuddle in more than 99 of 100 samples, and every reader below them in all of them. Against bleedability it is a tie (60 to 40), and Coldblood without `--sharp` is slightly behind it (24 to 76). rs-trafilatura reaches 0.891, as plain text rather than Markdown.

The race is public: [the run](https://github.com/0motionguy/coldblood/actions/runs/53158308496) on one of GitHub's machines (Intel Xeon Platinum 8370C, a slower one: every reader that runs on it took longer than in [an earlier run](https://github.com/0motionguy/coldblood/actions/runs/53130514715)), each reader alone, one page at a time, read from memory. Anyone can run it again. [bench/](bench/) shows how each reader was called, and has the other races: PDFs, whole websites, what a site is built with, and its API endpoints.

**PDFs:** the public benchmark [olmOCR-bench](https://huggingface.co/datasets/allenai/olmOCR-bench) asks whether the text is there, in the right order, with its tables, and whether running headers are left out. We used 256 of its 1,403 pages that nobody here has looked at, 20 of them scans, from its sections on headers and footers, small print, columns and tables (formulas and old scans are left out). The score is the percentage of 1,059 questions answered correctly. [The run](https://github.com/0motionguy/coldblood/actions/runs/53119749625) is public too:

| Reader | 236 pages with text | All 256, with the scans | Time per page with text |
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

MinerU and Marker run neural networks on every page. Coldblood does so only for pages that are images. Two of the 236 are: scans with a line of text stamped on them. It reads the other 234 in 20 ms each. It has three PDF readers: bloodparse's own, sealed and without the large PDFium library beside it; a second for price lists and for whatever the first one cannot read; and a third for scans and images. Tables come out as tables, formulas as LaTeX between dollar signs, quotes and dashes as they are in the document.

**What a website is built with:** the front pages of sixty websites picked at random, saved once and given to every program. Products found on all sixty together:

| Program | Products found |
|---|---:|
| **Coldblood**, from the page alone | 789 |
| **Coldblood**, with the domain's public DNS records | 1,233 |
| httpx | 433 |
| webanalyze | 278 |
| WhatWeb | 119 |

We picked forty of the findings only Coldblood made, at random, and checked them by hand: 39 were right.

## Use it

```sh
coldblood https://example.com                 # a page
coldblood report.pdf table.xlsx talk.pptx      # files: also Word, OpenDocument, RTF, EPUB, CSV, scans and pictures of print, saved pages
coldblood crawl https://example.com --max 200 --out pages/
coldblood autopsy stripe.com                  # what it is built with, and what its domain gives away
coldblood drill discord.com/login --live      # deeper: its endpoints, WebSockets, libraries, routes, caching
coldblood contacts https://example.com        # who is behind it: mail, phone, address, profiles, people
coldblood do quotes.toscrape.com/scroll "How many quotes by Albert Einstein does the whole list hold?"
coldblood proof                               # what the sealed part could reach: nothing
```

A crawl starts at the URL you give it. When you start at the site root, it looks for `/sitemap.xml` and `/sitemap_index.xml` and asks for sitemap locations in `robots.txt` alongside them. It waits for late hints only if the standard maps yield no addresses. To follow the site’s rules and crawl delay, add `--robots` to `coldblood crawl` or pass `robots: true` to `crawl()` or `crawl_site`.

With `--attachments`, a page lists linked files, embedded documents and images in its main text and figures. A PDF without a file ending, as on arXiv, is known by its URL or the words of its link. For example, `coldblood crawl https://example.org/reports --attachments --max 10 --json` follows those files on the same site within the crawl's page, path and depth limits. Reading a picture for text can take several seconds. Use `attachments: true` with `read`, `crawl`, `read_page` or `crawl_site`. Each page lists up to 64 files it found in `attachments`. Only files read have a result of their own.

### Deeper: `drill`

The autopsy looks at the page. The drill also reads the scripts the page loads and reports what they talk to, each finding with the file and the exact text it came from. Part of its report on `discord.com/login`:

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

- **Data doors**: the endpoints a script calls, with GET or POST where the script says so, and the names of GraphQL queries and server functions. Also what the site offers by itself: its feeds, its API, the page as JSON (17 of 60 front pages picked at random say where) or as Markdown.
- **Open lines**: WebSockets, event streams, and the services behind them.
- **What it ships and runs on**: libraries that state their version, workers, WebAssembly, WebGL, IndexedDB, passkeys, tools for agents (WebMCP).
- **How it loads and what is cached**: protocol, compression, the largest scripts, what the browser may keep and for how long.
- **What it tells programs like yours**: llms.txt, an API catalog, the card of an MCP server, and which AI crawlers its robots.txt turns away.

`--live` also opens the page in the browser you have and listens: which endpoints it really calls, the names of the fields that come back (never their values), how many messages a WebSocket brings, how long until the first words appear. `--twice` opens it a second time and reports what the cache saved. The drill requests what the page itself loads and five files that sites publish for visitors like it. It never tries an address it finds, and it leaves out whatever looks like a key.

The scripts have an engine of their own, written in Blood: it reads the 738 scripts of 15 well-known websites, 60 MB, in 0.28 seconds on one core.

A page that is empty until its scripts have run is opened in the Chrome, Edge, Brave or Chromium you already have, without a window and with a throwaway profile. `--no-browser` turns this off.

### It uses a page: `open_page` and `use_page` for agents, `do` for you

Much of the web only appears after a click: a tab, a filter, a search, the next page of a list. Coldblood opens such a page in the browser you have and describes it as text, with a number for every control:

```
# Our prices
[31 tab "Monthly" chosen] [32 tab "Yearly"]
Plan | Price
Starter | $9
Pro | $29
```

**Your agent steers it itself.** `open_page` returns the page like this. `use_page` takes up to five steps at once, `press 32`, `type 5 blue shoes`, `key Enter`, `choose 7 Price`, `scroll down`, `find Starter`, `rows 80 Price`, and returns what was done, only what is new on the page, and the address the new data came from. There is no second model in between, and no key.

**Without an agent**, `do` asks a model of your choice: one on your own computer (Ollama) or any other with a `/chat/completions` address.

```sh
export COLDBLOOD_MODEL=...        # its name; also COLDBLOOD_MODEL_URL and COLDBLOOD_MODEL_KEY when it is not Ollama on this computer
coldblood do scrapethissite.com/pages "Open the page about Oscar winning films, show 2012, and give me the three with the most awards" --want '[{ "title": text, "awards": number }]'
```

The answer comes as data, and every value in it is checked against the pages that were seen: whatever appeared on none of them is pointed out. `--recipe <file>` saves the steps of a task that worked. Next time it starts with them, and the model only has to read the answer. If the website has changed, it carries on from there.

It never signs in, buys, sends a message, enters anybody's details or leaves the website it was given, whoever steers it. This is checked before every step, by what a control is (the form it belongs to, what its fields ask for, where it leads) and by its wording in sixteen languages. It is a precaution, not a wall. What protects you is that this browser has no name, no login and no cookies of yours.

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

`connect` finds the agents on your computer, shows what it would change, and asks first. It knows Claude Code, Codex, Cursor, VS Code, Claude Desktop, Gemini CLI, Antigravity, Windsurf, Devin, Kiro, Zed, Copilot CLI, OpenCode, Kilo Code, Cline, Amp, Droid, Junie, Kimi Code, Pi, OpenClaw and LM Studio. We started eight of them with the settings it writes, and all eight connected: Claude Code, Codex, Gemini CLI, OpenCode, Kilo Code, Droid, Pi and OpenClaw. Seven also listed its tools; Gemini CLI did not ask for them. In a settings file it adds its own entry, changes nothing else, and keeps a copy of the file as it was. An entry you made yourself is left alone. `coldblood connect cursor codex` connects only these two, and `coldblood disconnect` removes it again.

Installed this way it answers an agent after 0.1 seconds and uses about 30 MB while it waits. Through `npx` each session needs 2 seconds and 133 MB (Windows 11, Node 24.5). To try it without installing anything:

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

It speaks the [MCP standard](https://modelcontextprotocol.io/specification/2026-07-28) of 28 July 2026 and the four versions before it. A long crawl reaches the agent in parts that fit its context window, the first within 40 seconds, while the crawl goes on. What a site is built with and who is behind it come as text and as typed data.

### In your code

```js
import { read, crawl, autopsy, drill, contacts, task, readPage, readPdf } from "coldblood";

const page = await read("https://example.com");   // { title, markdown, links, meta, data, status, via, notes }
const text = readPdf(bytes).text;                  // bytes in, text out, no network
```

In a browser or an edge worker, where there is no Node, pass in the engines yourself, only the ones you use:

```js
import { useEngines, readPage, readPdf } from "coldblood/web";
const engine = (name) => WebAssembly.compileStreaming(fetch(`/${name}.wasm`)); // unpacked from wasm/ in the package
useEngines({ page: await engine("page"), paper: await engine("paper"), pdf: await engine("pdf") }); // a PDF has two readers
```

## Manners

Coldblood identifies itself. A crawl ignores `robots.txt` rules and delays by default. Use `--robots` to follow them. If a site asks for fewer requests, the crawler waits up to a minute, retries once and stops if the site asks again. It passes no login and solves no captcha.

It tells you how far to trust an answer. It reads scans and images in printed Latin letters, and marks text that came from an image, because a figure in it may be wrong. A very long PDF is read as far as time allows, and the answer says how many pages it covers.

It has no telemetry and sends nothing home; [PRIVACY.md](PRIVACY.md) says what leaves your computer, to whom, and why.

## Do not take our word for it

There are nine engines, each in a file of its own: one reads pages, two read PDFs (where the first does not understand a page in full, or breaks its words apart, you get the second one's), one reads scans and images, one reads Office files and e-books, one knows websites (what they are built with, who is behind them, their `robots.txt` and sitemaps), one finds the endpoints in their scripts, one decides what is content, and one talks to your agent. `coldblood proof` takes them out of the package you installed and prints what they ask their host for. The answer is an empty list, and that is a property of a WebAssembly file, not a promise. A counter built into each file stops it after a fixed amount of work, and its memory is capped, so a page made to hang a reader does not hang this one.

The source of all nine lies open. With [Blood 0.0.30](https://github.com/anomalyco/blood/releases/tag/v0.0.30) on your computer, one command checks and tests every one of them. Five lie here whole. The other four build on other people's work, so it first fetches their sources, each at one fixed commit:

```sh
node engine/lay.mjs check
```

The files in the package are built from these sources. A check on GitHub rebuilds them with every change and compares them byte for byte with the ones in the package. Here you need only Docker:

```sh
for name in page paper pdf eyes office site places judge mcp; do docker build -f engine/$name/Dockerfile -o wasm engine; done
```

## Whose work this builds on

The page engine builds on [Blood Browser](https://github.com/context-dot-dev/blood-browser) (MIT) and the word lists of [Defuddle](https://github.com/kepano/defuddle) (MIT), the engines for PDFs are the reader of [bloodparse](https://github.com/doug-andrade/bloodparse) (Apache 2.0) and [pdfsheaf](https://github.com/Hilani/pdfsheaf) (BSD 3-Clause), and the one for Office files is that part of bloodparse. [NOTICES.md](NOTICES.md) says what is theirs and what is ours. Coldblood itself is MIT.

Made by [@itsmiroko](https://x.com/itsmiroko), who also makes [PNL Terminal](https://terminal.pnl.social), for when there is blood on the charts.
