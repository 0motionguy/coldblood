# The page engine

HTML in UTF-8 goes in, the finished page comes out: its Markdown, title, links, meta and data. One call, one answer, and nothing in it can reach a file, the network or the clock.

| Package | What it does | Lines |
|---|---|---:|
| `pagetext` | the calls from outside: `page_read`, `page_select`, `page_open`, and `page_utf8` for a host whose texts are UTF-16 | 125 |
| `extract` | what is content and what is not, and the Markdown writer | 9,040 |
| `html` | the tokenizer and the tree builder of the HTML standard | 4,592 |
| `dom` | the tree: a node takes 64 bytes and owns nothing, its letters are pieces of the page | 494 |
| `css` | selectors, for `select` | 1,790 |
| `base` | numbers of nodes, names as numbers | 634 |

`html`, `dom`, `css` and about half of `extract` began as those of [Blood Browser](https://github.com/context-dot-dev/blood-browser) at commit `5be02c6` (MIT). What a browser needs beyond reading a page
once is left out, and the tree is written anew. [NOTICES.md](../../NOTICES.md) says whose work is in here.

```sh
docker build -f engine/page/Dockerfile -o wasm engine      # from the root of this repository
```

With Blood 0.0.25 on your computer, `blood check` and `blood test` work in this folder.

Whoever changes something here has a hard judge at hand: the 2,008 pages of [WCXB](https://github.com/Murrough-Foley/web-content-extraction-benchmark). Read them with the version before
and the version after; what changes in an answer has to be meant.
