# The PDF engine

A PDF goes in, its pages come out as Markdown: tables, headings, lists, and paragraphs whose lines are joined again. Nothing in it can reach a file, the network or the clock.

What opens the file, decrypts it and finds out which letter stands where is [pdfsheaf](https://github.com/Hilani/pdfsheaf) (BSD 3-Clause), taken at the commit in the `Dockerfile`, with
one repair of ours for older PDFs (`fonts.mjs`): papers that TeX set with bitmap fonts, and journals that only numbered the letters of their fonts, came out empty. pdfsheaf also writes PDFs, fills in forms and draws on pages; of its ways in
only the nine of a reader stay, and so nothing of that is in the file.

Ours is the package `paper`: out of the places of a page's words come its rows and columns, what is set larger than the rest, and what stands alike at the head or foot of many pages
or only says "Page 3 of 12" (`markdown.blood`); a price that stands alone goes to its item (`prices.blood`); two items of a price list under each other, each with its price, stay two lines,
and the figures of one number that a file sets one by one are one number, "202 3" is 2023 (`words.blood`). `call.blood` is the one call for it, `bpdf_markdown`. No other word is lost
or changed: what is not understood stays a line of its own.

```sh
docker build -f engine/pdf/Dockerfile -o wasm engine      # from the root of this repository
```
