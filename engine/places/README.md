# The engine for programs

A program of a website goes in, and out comes what it says of whom it talks to, as JSON: the addresses it asks for data and by which method, the lines it keeps open, the libraries it carries with their versions, its GraphQL questions, the functions of the server it calls by name, the pages of the site it knows, what it makes of the browser, and where the site's other programs lie. Nothing in it can reach a file, the network or the clock, and none of the addresses is ever tried.

`main.blood` walks over the program once, sixteen letters at a time, and finds the places that are worth a look (`table.mjs` makes its tables). `tell.blood` reads what stands there; `texts.blood` knows texts in quotes, with what a program joins on to them and how it asks; `address.blood` knows which addresses lead to data and tells them without keys; `page.blood` does the same for the programs and tags of a page.

It was written from the patterns in JavaScript that did this before, and held against them: 20,000 programs made by chance gave the same answers but for one, where the patterns had counted letters instead of bytes, and 326 real ones, 41 MB, gave the same in every case. `test/drill.test.ts` keeps the answers of four thousand.

```sh
docker build -f engine/places/Dockerfile -o wasm engine      # from the root of this repository
```
