# The engine for pictures

A page that is a picture goes in, what is printed on it comes out as Markdown: scanned and photographed pages of a PDF, pages whose letters were turned into shapes, and picture files by themselves (JPEG, PNG, GIF, WebP, BMP, TIFF; a scan of one bit a point as well, packed as a fax or not). Nothing in it can reach a file, the network or the clock. It is asked only where the two readers of letters found none, so a PDF with text never waits for it. With `--look` it also reads the pictures that stand among the text, each by itself and in its place, and scans under which somebody has laid letters that a program read before: the better of the two is told (`engine/pdf/paper/choose.blood`).

- `sheet/` paints the page (`paint.blood`): its photographs, and whatever is drawn as a shape. JPEG, PNG and the like are unpacked by Blood's own package `image`; the two kinds that office scanners use are ours, fax (`fax.blood`, T.4 and T.6) and JBIG2 (`jbig.blood`, T.88 without its Huffman kind). `page.blood` puts the words that were read into the order of reading, columns one after the other. The numbers that count the lines of a patent go (`counted.blood`), and so do running heads and page numbers (`running.blood`); the numbers of a chart's axis and the title at its side are told by themselves behind the rest, so they do not stand among the cells of a table. The Markdown is then made by the package that does it for every other page (`engine/pdf/paper`): tables, headings, paragraphs.
- `nets/` finds the lines and reads them with two small networks, a million numbers together. `net.blood` does their arithmetic, eight numbers at a time; `find.blood` makes lines out of what the first one marks; `read.blood` cuts a line out, makes it forty rows high and turns what the second one says into words (what stands on its end is read from above and from below, and the surer reading counts); `turn.blood` turns a sheet that lies on its side or stands on its head.
- `main.blood` holds the ways in.

The networks are [sumoOCR-tiny](https://github.com/docsumo/sumoOCR-tiny) by Docsumo (Apache 2.0), made of PaddlePaddle's PP-OCRv6 tiny (Apache 2.0), at one commit and with their checksums in the `Dockerfile`. `pack.mjs` puts them into the form that `net.blood` reads (`onnx.mjs` opens their files) and into the engine's own file, as a section that only the host looks at: it hands them over with the first page.

What it does not read: handwriting and type that looks like it, letters that are not Latin, JPEG 2000. A letter can be wrong, a figure now and then.

```sh
docker build -f engine/eyes/Dockerfile -o wasm engine      # from the root of this repository
```
