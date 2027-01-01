# Optional public data

Ordinary reads and crawls need no provider, key or account. This separate command sends **one public question to the source you name**. It never runs because a website refused a page. No provider or paid fallback follows an error.

Choose a provider, put your own credential in the environment of the process and leave it out of command arguments, configuration committed to source control and chat. Use `COLDBLOOD_MONID_KEY` for Monid and `COLDBLOOD_TREG_TOKEN` for Treg.

```sh
coldblood data monid community r/astronomy
coldblood data monid reddit "lunar eclipse"
coldblood data treg web "transit of Venus NASA"
coldblood data treg captions "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
```

| Job | Subject | Source | Answer |
| --- | --- | --- | --- |
| `web` | Search phrase | Treg | Titles, addresses and snippets. The linked pages have not been read. |
| `reddit` | Search phrase | Monid | One page of matches. We request 25, the maximum in the tool schema. The public page lists 10. |
| `community` | Subreddit name | Either | One page of recent or popular entries in provider order |
| `post` | Reddit post URL | Monid | Post with available title, author, date, text, score and comment count |
| `comments` | Reddit post URL | Either | One page of replies with available IDs, parents, authors, times and scores |
| `captions` | YouTube URL or video ID | Either | Language and transcript, with segment times in milliseconds when supplied |

`via` and `job` identify the source. `costUsd` records the reported charge in dollars. `null` means the provider did not report one. Missing counts stay absent. A score of zero stays zero. An item can be a title alone. A comment refers to its thread even if the provider supplies no individual link. The answer flags partial lists and text ending in an ellipsis. Times and bylines come from the provider. No links, media or download instructions inside its answer are followed.

To read a saved **provider response** offline, append `--saved response.json` to the same command. This reports any charge in that response and sets `saved: true`. It never asks for a key. The input limit is 2 MiB. A normal successful result is already JSON and can be used as it stands.

## Spending

Every default call selects a free route. Running out of free calls stops there. Monid gets up to 90 seconds for the initial response. If it accepts a job, the program can check the status of that same job for up to 24 more seconds. Treg gets 30 seconds in total. A pending run is never started twice. A provider-level Monid 404 gives an empty result with a note about availability. Refusals, rate limits, unreadable answers and failed runs are errors. On a timeout check the provider before repeating the request.

A **separate priced Treg call** requires both `--paid` and `--max-cost <USD>`. A limit alone cannot enable payment. Coldblood checks the public catalog without credentials or your question, requires a fixed per-call or per-success price, prints the quote on stderr and sends the quoted amount as the Treg reservation ceiling. It refuses varying prices and quotes above the limit. Treg reports the settlement separately. A missing settlement or overcharge raises an error and must be checked with Treg. The ceiling applies to one Treg reservation. Separate billing arrangements you have with upstream providers are outside Coldblood. No priced Monid calls are supported.

## Library and agents

```js
import { question, querySource, savedSource } from "coldblood/sources";
const q = question("monid", "community", "astronomy");
const result = await querySource(q);
// For a saved provider response, use savedSource(q, jsonText).
```

The optional library export accepts an abort signal. A priced Treg request requires `paid: { maxCostUsd, accept }`. Only a synchronous `accept(quoteUsd)` returning `true` approves that quote.

`coldblood mcp --sources monid,treg` enables `query_source` for those two providers. You can enable either one alone. The tool accepts `source`, `job` and `subject`. It cannot spend money, supply a key or open a local file. Send only public material. Long answers are JSON in text parts. Continue with the same arguments and the indicated `from` offset. The latest long answer is kept briefly for this session. An expired continuation fails without a new request.

## What we checked

| Date | Observation | Practical limit |
| --- | --- | --- |
| 28–29 Dec 2026 | Earlier Monid Reddit searches took 15–19 seconds. Some failed runs also carried a completed status. | Check the outcome as well. A complete thread is never assumed. |
| 28–29 Dec 2026 | Seven of ten simultaneous Treg requests hit a limit in one trial. Eight sequential calls in another trial went through. | Free capacity can vary by time and tool. Avoid bursts. |
| 1 Jan 2027 | A Treg free web search through its MCP service returned 10 rows at $0. The public price catalog identified all four routes. | This did not test paid settlement or guarantee coverage of any site. |
| 1 Jan 2027 | The [Monid Reddit catalog](https://monid.ai/free-reddit-api) lists up to 1,000 characters of post text, up to 25 comments and 50 free requests per hour with a daily limit of 200. | Actual availability can be lower. A preview or a missing post can never establish what was in the complete thread. |

Tests of the client use invented records and mocked transport. See [Monid runs](https://docs.monid.ai/api/run.html), [Monid transcripts](https://monid.ai/free-youtube-transcript-api), [Treg free calls](https://treg.to/free) and the [Treg REST catalog](https://treg.to/docs) for current terms and availability.
