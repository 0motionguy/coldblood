// The public benchmark WCXB: its test pages, and its own formula (words in common, F1).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";

/** The 511 test pages in the order of their numbers: address, content as it was marked by hand, kind, and the HTML when it is asked for. */
export function pagesOf(folder = "") {
  const at = (...p) => join(folder, "test", ...p);
  return readdirSync(at("ground-truth"))
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => {
      const id = f.slice(0, -5),
        d = JSON.parse(readFileSync(at("ground-truth", f), "utf8"));
      return {
        id,
        url: d.url || "https://example.com/",
        content: d.ground_truth?.main_content ?? "",
        html: () => gunzipSync(readFileSync(at("html", `${id}.html.gz`))).toString("utf8"),
      };
    });
}

// The benchmark compares plain text, so an answer in Markdown becomes one first: pictures go, of a link its words stay, tags, addresses and signs go.
const said = (md) =>
  md
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/(?<!\\)<\/?[a-z][^<>]*>|<!--[^]*?-->/gi, " ")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/\\(?=[^\p{L}\p{N}\s])/gu, "")
    .replace(/(?<![\p{L}\p{N}])_+|_+(?![\p{L}\p{N}])/gu, " ")
    .replace(/[#>*`|~]+/g, " ");
// What stands in a fenced block or between backticks stays as it is: the "<" of a program begins no tag, and the "_" of a name is part of it.
const CODE = /(^ {0,12}(`{3,}|~{3,})[^\n]*\n[^]*?^ {0,12}\2[`~]*[ \t]*$|(?<!`)(`{1,2})(?!`)(?:(?!\n[ \t]*\n)[^])+?(?<!`)\3(?!`))/m;
const bare = (md) =>
  md
    .split(CODE)
    .map((part, i) => (i % 4 === 0 ? said(part) : i % 4 === 1 ? part.replace(/^ {0,12}(?:`{3,}|~{3,}).*$/gm, " ") : ""))
    .join("");
const count = (text) => {
  const n = new Map();
  let all = 0;
  for (const [w] of text.toLowerCase().matchAll(/[\p{L}\p{N}_\p{M}]+/gu)) {
    n.set(w, (n.get(w) ?? 0) + 1);
    all++;
  }
  return { n, all };
};
/** F1, precision and recall of an answer. */
export function score(answer, content) {
  const a = count(bare(answer)),
    b = count(content);
  if (!b.all) return a.all ? [0, 0, 0] : [1, 1, 1];
  let both = 0;
  for (const [w, k] of a.n) both += Math.min(k, b.n.get(w) ?? 0);
  const precision = a.all ? both / a.all : 0,
    recall = both / b.all;
  return [precision + recall ? (2 * precision * recall) / (precision + recall) : 0, precision, recall];
}
