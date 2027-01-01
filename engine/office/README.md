# The office engine

`src/feed.blood` reads RSS 2.0 and Atom with the same XML scanner. With input kind 4, each output field begins with a one-byte tag and ends at a zero byte. An `i` starts an entry, and `!` marks a feed with more than 500 entries. Kind 5 adds feed enclosures. Each `E` (element base) precedes one `e` (file address). A `?` marks more than 256 enclosures. The page engine reads HTML inside the entries.

Word, Excel, PowerPoint, OpenDocument, RTF, the formats of 1997 (`.doc`, `.xls`, `.ppt`), books (EPUB) and tables as text (CSV, TSV): one file in, its Markdown out. Sealed like the others: no way to a file, the network or the clock, a limit on its work and its memory.

It is the office part of [bloodparse](https://github.com/doug-andrade/bloodparse) (Apache 2.0) at commit `ef0238a`: 32 files, unchanged. `src/borrowed.blood` holds the 36 functions and tables they call in the rest of that program, unchanged as well, each under the name of its file. `src/coldblood.blood` is ours: the way in from JavaScript and the reader for books, whose chapters are pages and go through the page engine.

## How well

Fifteen documents of authorities and universities (5 Word files, 4 workbooks, 6 talks), against the words and cells that stand in their XML:

| Reader | Words found | Cells found | Links kept | All fifteen |
|---|---:|---:|---:|---:|
| **Coldblood** | 99.1 % | 99.94 % of 60,934 | 49 | 171 ms |
| Firecrawl's `anydoc-wasm` 0.2.5 (Rust) | 99.2 % | 99.98 % | 39 | 692 ms |
| blood-anydoc at `9735f6c` (Blood) | 99.9 % | 99.86 % | 0 | 132 ms |

What the first two seem to miss are the numbers and the footers of slides, and words with letters set lower ("K<sub>ow</sub>"), which this count takes for two. blood-anydoc is the quickest and smallest; it drops the addresses of links and leaves words apart where the file changes its type in the middle ("**P****eri****odic Report**").

## Building it

```sh
docker build -f engine/office/Dockerfile -o wasm engine
```
