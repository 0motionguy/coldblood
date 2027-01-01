# The paper engine

A PDF goes in, its pages come out as Markdown: tables (drawn, or only by where their words stand), headings, lists, code, paragraphs, two columns read one after the other, and no running heads and feet. Nothing in it can reach a file, the network or the clock.

It is [bloodparse](https://github.com/doug-andrade/bloodparse) (Apache-2.0) without PDFium: its own reader of PDFs, its tables and its Markdown. `lay.mjs` takes them out of its sources unchanged, by the list in `keep.txt`; `newer.mjs` writes two lines of them in two steps each, as the newest Blood wants it. Ours are four files: `coldblood.blood` is the one way in, `heads.blood` takes page numbers out of the text, with the running heads and feet they stand in, when they can be nothing else or the pages around count on, `slant.blood` lets italics end where they end, and `pipes.blood` gives a table whose cells span others the same form as every other table: pipes, with the spanning text in each of its cells.
Quotes and dashes stay as the document has them. Formulas come as LaTeX between dollar signs.
This reader takes no page that it does not understand in full. So the other engine for PDFs (`engine/pdf`) reads every page as well, and its page is told where this one left it, lost most of its letters, or tore words in two or prices from what they are the price of; and where the page is a price list (`src/pdf.ts`).
A long document is read in parts of 250 pages, each with a counter of its own for the work; when a part takes too much, the other engine tells the rest.

```sh
docker build -f engine/paper/Dockerfile -o wasm engine      # from the root of this repository; three to five minutes and about 1 GB of memory
```
