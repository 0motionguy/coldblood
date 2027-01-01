# Working on Coldblood

```sh
npm ci
npm test                     # needs no internet, and Node 22.18 or newer: it runs the TypeScript as it is
npm run typecheck
npm run build && node dist/cli.js https://example.com
```

There are no dependencies, and there will be none.

## A new sign for the autopsy

One line in [`src/signs.ts`](src/signs.ts): what kind it is, its name, and the texts that show it. Nothing has to be compiled. The head of that file says how a text is written, and a line that cannot be read stops the tests.

```
builder | Webflow | data-wf-(page|site)="{word:1-30}"
```

Take the text from a real page that is built with it, one that stands on no page that is not.

## The engines

They are written in [Blood](https://blood-lang.org) and stand in `engine/`, one folder for each file in `wasm/`. You need Docker and nothing else:

```sh
docker build -f engine/page/Dockerfile -o wasm engine
```

The files in `wasm/` are what these sources give, byte for byte; a check on GitHub builds them anew with every change. Without Docker, change the source alone: that check then fails and hands you the file that belongs to it (at the foot of its page, under "Artifacts"). A change to how pages are read comes with the count before and after on the 511 test pages ([`bench/`](bench/) says how): it may not lose a page.

## What a change needs

- A test that fails without it.
- Examples are pages of governments, standards, documentation and large companies, and never hold a person's address.
- Nothing under a licence that is stricter than MIT, BSD or Apache, not a line and not a word list. [NOTICES.md](NOTICES.md) says whose work is in here.
- A way to make a program hang or to get out of the box goes to [SECURITY.md](SECURITY.md) and not into an issue.
