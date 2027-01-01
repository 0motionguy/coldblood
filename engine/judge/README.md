# The judge

The page engine leaves out what is clutter for sure. What it keeps still has menus of related things, boxes to share and forms among the content: of a hundred words it kept on the test pages of [WCXB](https://github.com/Murrough-Foley/web-content-extraction-benchmark), 17 were none. The judge goes over that once more.

It measures 70 things of every block (a paragraph, a heading, a list, a table): how long it is, how much of it is links, where it stands, what stands around it, what the page says of itself. A model of 80 small trees says how likely the block is content. Then the blocks stay for which the page as a whole comes out best. It never sees what a text means, only its numbers, so it is quick and works in every language alike.

What people come for stays, wherever it stands: a telephone, a mail address, hours, days, a link to a map, and a price that is no link with the words beside it, unless the page is a shop's page for one of its goods.

And a list keeps no holes. A menu, a list of prices or a table of hours is a row of small blocks; one that would go from its middle comes back when most of those around it stay, and a heading stays with what stands under it. On 195 real pages that nobody was taught on (menus, shops, offices), 227 of 20,912 blocks go; without this rule it was 872, among them hundreds from the middle of a list.

| WCXB, 511 test pages | F1 | Precision | Words kept | Pages with F1 of 0.8 or more |
|---|---:|---:|---:|---:|
| Coldblood | 0.881 | 0.833 | 0.979 | 418 |
| Coldblood, `--sharp` | 0.888 | 0.846 | 0.974 | 425 |

It costs half a millisecond a page and 39 KB. Four blocks are asked at a time: of every tree all 23 questions are put to all of them, and what is left of its 24 answers tells the one that walking down
the tree would have found.

## Why it is an option

It was taught on 1,497 pages, and 32 of them have more than 400 blocks. Of a day's AI papers at arXiv, one page of 1,677 blocks, it takes 247 abstracts for clutter, and it is sure of it: for the model they look like the teasers of other articles. Of Wikipedia's list of Nvidia cards it leaves out 14 tables. An article, a guide or a thread gets better by it, a long list does not, so Coldblood reads without it unless you ask.

## Teaching it again

```sh
git clone https://github.com/Murrough-Foley/web-content-extraction-benchmark wcxb && mkdir rows
node engine/judge/teach/rows.mjs wcxb rows          # 70 numbers a block, out of the engine itself
python engine/judge/teach/teach.py rows try         # judged on development pages it has not seen
python engine/judge/teach/teach.py rows write       # writes trees.blood, judged once on the test pages
docker build -f engine/judge/Dockerfile -o wasm engine
```

The sizes, the rules and the bar were chosen on the 1,497 development pages alone. Any change to what is measured (main.blood, src/judge.ts) needs a new teaching.
