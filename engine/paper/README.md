# The paper engine

A PDF goes in, its pages come out as Markdown: tables (drawn, or only by where their words stand), headings, lists, code, paragraphs, two columns read one after the other, and no running heads and feet. Nothing in it can reach a file, the network or the clock.

The reader, tables and Markdown come from [bloodparse](https://github.com/doug-andrade/bloodparse) (Apache-2.0) without PDFium. `lay.mjs` takes them from its sources by the list in `keep.txt`. `newer.mjs` writes two lines in two steps each, as the newest Blood wants it, and lets the reader ask `signs.blood` how a font names its glyphs.

Our ten files start with `coldblood.blood`, the way in. `signs.blood` knows fonts that lie about their letters: in journals of 2000 to 2015 a minus was lost and "=" read "¼", and in papers of old the ligatures, quotes and dashes that TeX has drawn dot by dot. Before the lines turn into paragraphs, `heads.blood` keeps the checks from bloodparse and passes the outer rows to `band.blood`. It weighs their distance from the edge, the space to the text, the type and the words on the row. This works even on a single sheet. After layout, `heads.blood` also takes out page numbers and running lines where the words or the count on nearby pages make them clear. `slant.blood` lets italics end where they end. `pipes.blood` writes tables with pipes, repeating the text of a spanning cell in each cell it covers. `whole.blood` puts together what the page cut in two: a word at the end of a line, whose hyphen stays where it belongs to the word, and a sentence that goes on in the next column. `address.blood` puts an address together that goes on in the next line, for the other reader of PDFs as well. `links.blood` tells an address once that links to itself. `pictures.blood` puts the pictures of a page between its blocks, each in its own column, when somebody asks for them (`--look`): the engine for pictures reads them then, and what they say takes their place. What stands in the margin is the sign of a house and stays out, like a running head.

Quotes and dashes stay as the document has them; three dots are written as three. Formulas come as LaTeX between dollar signs.
This reader takes no page that it does not understand in full. So the other engine for PDFs (`engine/pdf`) reads every page as well, and its page is told where this one left it, lost most of its letters, or tore words in two or prices from what they are the price of; and where the page is a price list (`src/pdf.ts`).
A long document is read in parts of 250 pages, each with a counter of its own for the work; when a part takes too much, the other engine tells the rest.

```sh
docker build -f engine/paper/Dockerfile -o wasm engine      # from the root of this repository; three to five minutes and about 1 GB of memory
```
