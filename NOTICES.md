# What is inside, and whose it is

Coldblood itself is MIT (`LICENSE`). Its nine WebAssembly files are built from source by the Dockerfiles in `engine/` and hold work of others. Every licence stands in full in `engine/licenses/`.

**`wasm/page.wasm.br`**, web page to Markdown, written in Blood

- [Blood Browser](https://github.com/context-dot-dev/blood-browser) at commit `5be02c6`, MIT, © 2026 Context.dev and Blood Browser contributors: the tokenizer and the tree builder of the HTML standard (`html`),
  the CSS selectors (`css`), the numbers of names (`base`) and the base of the Markdown writer (about half of `extract`). Cut down to what reading a page once needs, and changed for speed; the tree (`dom`) keeps their shape and is written anew.
  What decides which part of a page is its content, reads names, prices and questions, puts a page right before it is read and writes the finished answer is ours.
- [Defuddle](https://github.com/kepano/defuddle), MIT, © 2025 Steph Ango: the word lists and weights we started from in `main_content.blood`.
- [Blood](https://github.com/anomalyco/blood) 0.0.30, its standard library, MIT, © 2026 Anomaly.
- The named characters of the [HTML standard](https://github.com/whatwg/html), BSD 3-Clause, © WHATWG.

**`wasm/paper.wasm.br`**, PDF to Markdown, written in Blood

- [bloodparse](https://github.com/doug-andrade/bloodparse) behind 0.2.0, at commit `1cbd64e`, Apache License 2.0, © its authors: its own reader of PDFs, its tables and its Markdown, unchanged but for two lines that the newest Blood takes only in two steps (`engine/paper/newer.mjs`); `engine/paper/lay.mjs` leaves out what needs PDFium, OCR or Office.
  bloodparse is a port of [LiteParse](https://github.com/run-llama/liteparse). Its NOTICE stands in `engine/licenses/bloodparse-NOTICE.txt`. Our files in `engine/paper` are the way in (`coldblood.blood`), the checks for running lines and page numbers (`heads.blood` and `band.blood`, including a replacement for `page_chrome`), and four functions for italics, tables and words at the end of a line, with what puts cut sentences together (`slant.blood`, `pipes.blood` and `whole.blood`).
- [Blood](https://github.com/anomalyco/blood) 0.0.30, its standard library, MIT, © 2026 Anomaly.

**`wasm/pdf.wasm.br`**, the second reader of PDFs, written in Blood

- [pdfsheaf](https://github.com/Hilani/pdfsheaf) at commit `78be2f0`, BSD 3-Clause, © 2026 Ahmad Hilani and the pdfsheaf contributors: its engine, as far as it reads, with one repair of ours (`engine/pdf/fonts.mjs`), and what it is built from (`engine-THIRD_PARTY.md`, `bpypdf-LICENSE.txt`).
  Ours is what makes tables, headings and paragraphs out of the places of the words, and what puts the prices of a list beside its items (`engine/pdf/paper`).
- [Blood](https://github.com/anomalyco/blood) 0.0.30, its standard library, MIT, © 2026 Anomaly.
- `engine/harden-wasm.mjs`, which puts the limits on work and memory into every file, is pdfsheaf's. Two things in it are ours, they make the limits cost less: a counter in a local, short copies in place. Its first lines say so.

**`wasm/eyes.wasm.br`**, what is written on pages that are pictures, written in Blood

- The two networks in it are [sumoOCR-tiny](https://github.com/docsumo/sumoOCR-tiny) at commit `09471fb`, Apache License 2.0, © 2026 Docsumo: `det.onnx` and `rec.onnx`, the same numbers in another order (`engine/eyes/pack.mjs`). They were made of PP-OCRv6 tiny of [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR), Apache License 2.0, © PaddlePaddle Authors. Both stand in `engine/licenses/sumoOCR-NOTICE.txt`.
- [pdfsheaf](https://github.com/Hilani/pdfsheaf) at commit `78be2f0`, BSD 3-Clause, as above, unchanged: what opens the file and unpacks it.
- [Blood](https://github.com/anomalyco/blood) 0.0.30, MIT, © 2026 Anomaly: its package for pictures (`pkg/image`), unchanged, and its standard library. How a page is painted, a line is found and read, and the networks are reckoned (`engine/eyes`) is ours; so are the readers of fax and JBIG2 in it.

**`wasm/site.wasm.br`**, what a website is built with and who stands behind it, written in Blood

- [Blood](https://github.com/anomalyco/blood) 0.0.30, its standard library, MIT, © 2026 Anomaly. The source in `engine/site` and the list of signs (`src/signs.ts`) are ours.

**`wasm/places.wasm.br`**, what the programs of a website say of whom they talk to, written in Blood

- [Blood](https://github.com/anomalyco/blood) 0.0.30, its standard library, MIT, © 2026 Anomaly. The source in `engine/places` is ours.

**`wasm/judge.wasm.br`**, which blocks of a page are its content, written in Blood

- [Blood](https://github.com/anomalyco/blood) 0.0.30, its standard library, MIT, © 2026 Anomaly. The source in `engine/judge` is ours.
- The numbers of its model were learned from the 1,497 development pages of [WCXB](https://github.com/Murrough-Foley/web-content-extraction-benchmark), © 2026 Murrough Foley, CC BY 4.0. No page and no text of it is in this repository.

**`wasm/office.wasm.br`**, Office files, books and tables as text to Markdown, written in Blood

- [bloodparse](https://github.com/doug-andrade/bloodparse) 0.2.0 at commit `ef0238a`, Apache License 2.0, © its authors: the 32 files of its office part in `engine/office/src`, unchanged, and `borrowed.blood`, 36 functions and tables out of other files of the same commit, unchanged, each under the name of its file.
  bloodparse is a port of [LiteParse](https://github.com/run-llama/liteparse); its NOTICE stands in `engine/licenses/bloodparse-NOTICE.txt`. `engine/office/src/coldblood.blood`, the way in and the reader for books, is ours.
- [Blood](https://github.com/anomalyco/blood) 0.0.30, its standard library, MIT, © 2026 Anomaly.

**`wasm/mcp.wasm.br`**, what agents say and are answered, written in Blood

- [Blood](https://github.com/anomalyco/blood) 0.0.30, MIT, © 2026 Anomaly: its core for the Model Context Protocol (`pkg/mcp` with `pkg/jsonrpc`), unchanged, and its standard library. The way in and what is made of a tool's arguments (`engine/mcp`) are ours.

**`bench/`**, the measurements (not in the npm package)

- `doors.mjs` holds the pattern of [LinkFinder](https://github.com/GerbenJavado/LinkFinder) at commit `1debac5`, MIT, © Gerben Javado, to count what it finds beside us.

**`site/`**, the page about Coldblood (not in the npm package)

- [three.js](https://threejs.org) r188, MIT, © 2010-2026 three.js authors (`site/three/LICENSE`). The blood, the blade, the ice and the veins are ours.
- The one-colour logos (`site/icons.json`, `site/sample/marks.json`) come from [Simple Icons](https://simpleicons.org) 16.28, for Scrapy, Go, GNU and Ruby 16.42 and for VS Code 12.0, [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/); those of Codex, Kiro, Antigravity, Devin, Kilo Code, OpenClaw, Junie, OpenAI, Microsoft, Azure, AWS and Adobe from [Lobe Icons](https://github.com/lobehub/lobe-icons) 1.107, MIT, © 2023 LobeHub; Droid's and Blood's from their own websites. They are the marks of the companies and projects they stand for, shown to say which one is meant; none of these has anything to do with Coldblood.
- [Sofia Sans Extra Condensed](https://github.com/lettersoup/Sofia-Sans) and [Commit Mono](https://commitmono.com), both under the SIL Open Font License 1.1 (`site/fonts/OFL.txt`).
- The files it shows and reads in front of you, saved on 31 December 2026 and unchanged:
  - `gpus.html`: [List of Nvidia graphics processing units](https://en.wikipedia.org/wiki/List_of_Nvidia_graphics_processing_units), Wikipedia contributors, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
  - `arxiv.html`: [new papers in cs.AI](https://arxiv.org/list/cs.AI/new), arXiv. Its descriptions of papers are free for any use ([CC0 1.0](https://info.arxiv.org/help/license/index.html)); the papers themselves are not in it.
  - `energy.xlsx`: [Energy Consumption in the UK 2026, primary energy tables](https://assets.publishing.service.gov.uk/media/6aac05e544ec1aa417346c37/ECUK_2026_Primary_energy_tables.xlsx), Department for Energy Security and Net Zero. Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).
  - `crawl.json`: which pages of the [Python documentation](https://docs.python.org/3/) link to which, how long each took and how many letters it has. No text of it is in the file.
  - `race.json`: which of the 511 test pages of [WCXB](https://github.com/Murrough-Foley/web-content-extraction-benchmark), © 2026 Murrough Foley, CC BY 4.0, each of nine readers read right, and how long it took for each. Of 41 pages of documentation it holds the address, of all others only their kind; no text of any.
  - `autopsies.json` and `drills.json`: what fifteen websites say about themselves in the open, in the headers and the source of their first page, in the programs it loads and in the public records of their domain. The names belong to their owners, and none of them has anything to do with Coldblood.
  - `kev.html` (CISA), `grids.html` (EPA), `fips203.pdf` (NIST) and the twelve pages in `pages.json` (CDC, EIA, EPA, Library of Congress, NASA, NIST, NOAA, National Park Service, USA.gov, USGS, National Weather Service): works of the United States government, in the public domain there. (In NIST's page the key of a map service is replaced by as many letters x.) None of these agencies has anything to do with Coldblood.

**`test/stations.pdf`**, a PDF of ours for the tests, holds letters of Bitstream Vera, © 2003 Bitstream, Inc. (free to use and to embed); it was made with ReportLab. It is not in the package.
