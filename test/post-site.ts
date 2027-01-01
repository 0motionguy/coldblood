// Fabricated public posts, served in memory to the library, command and agent alike.
import { EventEmitter } from "node:events";
import https from "node:https";
import { Readable } from "node:stream";

export const x = "https://x.com/ice/status/123",
  reddit = "https://www.reddit.com/r/ice/comments/b4y/first_frost/",
  shell = '<div id="root"></div><script src="app.js"></script>',
  tweet = {
    type: "rich",
    provider_name: "X",
    url: x,
    author_name: "River",
    html: `<blockquote class="twitter-tweet"><p lang="en">Cold &amp; clear<br>Ice at dawn.</p>&mdash; River (@ice) <a href="${x}">January 2</a></blockquote>`,
  },
  topic = {
    type: "rich",
    provider_name: "reddit",
    author_name: "river",
    html: `<blockquote class="reddit-embed-bq"><a href="${reddit}">First frost</a><br> by <a href="https://www.reddit.com/user/river/">u/river</a> in <a href="https://www.reddit.com/r/ice/">ice</a></blockquote><script>never include me</script>`,
  };

type Reply = { body: string | object; status?: number; headers?: Record<string, string> };
export const asked: URL[] = [];
export const site: { reply: (u: URL) => Reply } = {
  reply: (u) => ({ body: u.pathname === "/oembed" ? (u.hostname === "publish.x.com" ? tweet : topic) : shell }),
};
Object.assign(https, {
  get(u: URL, _: unknown, send: (stream: Readable) => void) {
    asked.push(u);
    const { body, status = 200, headers } = site.reply(u),
      json = typeof body !== "string",
      stream = Readable.from([Buffer.from(json ? JSON.stringify(body) : body)]);
    send(Object.assign(stream, { statusCode: status, headers: { "content-type": json ? "application/json" : "text/html", ...headers } }));
    return new EventEmitter();
  },
});
