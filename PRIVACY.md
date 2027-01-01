# Privacy

Coldblood runs on your computer and has no server of its own. It knows no account, counts nothing and sends nothing home.

What leaves your computer when you use it:

- **Optional data sources.** Only `data` or an explicitly enabled `query_source` tool sends a public question and your provider credential to Monid or Treg. A priced Treg request first checks its public catalog without the question or credential. A saved provider response is read offline. See [optional public data](docs/sources/README.md).

- **The questions to the websites you name.** The address, the program's name and version, and what every request carries (your internet address, the language "en-US"). A crawl from the site root can request sitemaps and `robots.txt` for sitemap locations. With `robots` enabled, a crawl checks `robots.txt` before it starts. `drill` asks for the programs the page loads and for five files that stand there for visitors like it (such as `llms.txt` and `security.txt`). A page that needs scripts is opened in your own Chrome, Edge, Brave or Chromium, without a window and with an empty profile that is deleted afterwards: none of your cookies, logins or extensions are in it. That browser loads what the page itself loads, also from others.
- **Names of domains, to Cloudflare's name service 1.1.1.1.** `autopsy` and `drill` ask it for the public records of the domain you name. All other names are looked up the way your computer always does it; only when a VPN answers every name with a private address is 1.1.1.1 asked for the true one.

- **Public post previews.** `--embed` sends the post address without its query or fragment to the publisher's own preview service, `publish.x.com` or `www.reddit.com`. A single read of an empty X script page can also ask for this preview. The preview request carries no custom headers from the page request.
- **What is pressed and typed on a page you have asked it to use, to that website**, as from any browser. Nobody's details are typed, nothing is sent in anybody's name.
- **The text of these pages, to the model you name, and only when you use `do`.** It gets your task and the text of the pages it goes through, at the address in COLDBLOOD_MODEL_URL; without one that is Ollama on your own computer. `open_page` and `use_page` ask no model: there the text goes to your agent.

What stays on your computer: the text that comes out, on your screen or in the folder you name with `--out`. Nothing is kept between two runs. `connect` writes one entry into the settings of the agents you choose, shows it to you first and leaves a copy of each file as it was; `disconnect` takes it out again.

An agent that uses Coldblood gets the text of the page. What happens to it there is a matter of that agent and its maker.

The page [coldblood.dev](https://coldblood.dev) reads files you drop on it inside your browser tab. They are not uploaded, and the page's own rules (`connect-src 'self'`) forbid it to talk to anybody else.

Questions: [open an issue](https://github.com/0motionguy/coldblood/issues). A fault that touches any of this: [SECURITY.md](SECURITY.md).
