// node engine/judge/teach/choose.mjs <WCXB> choice.json
// Only the choice is cross-validated. The underlying sharp reader has seen these development pages.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { score } from "../../../bench/wcxb-count.mjs";
import { readPage } from "../../../src/index.ts";

function features({ markdown: md, links, kind }) {
  const lines = md.match(/\S[^\n]*/g) ?? [];
  const count = (re) => lines.filter((l) => re.test(l)).length;
  return {
    chars: md.length, lines: lines.length, links: links.length, article: Number(kind === "article"),
    headings: count(/^#{1,6} /), table: count(/^\|/), list: count(/^(?:[-*+]|\d+\.) /),
    short: count(/^.{1,50}$/), paragraphs: count(/^.{180}/), average: md.length / Math.max(1, lines.length),
    linked: count(/\]\(/) / Math.max(1, lines.length),
  };
}

function fit(rows, depth = 0) {
  const total = rows.reduce((n, r) => n + r.gain, 0), min = 25;
  let cut, best = total * total / rows.length;
  if (depth < 3 && rows.length >= 2 * min) {
    for (const key of Object.keys(rows[0].x)) {
      const order = rows.toSorted((a, b) => a.x[key] - b.x[key]);
      let left = 0;
      for (let i = 1; i <= order.length - min; i++) {
        left += order[i - 1].gain;
        if (i < min || order[i - 1].x[key] === order[i].x[key]) continue;
        const value = left * left / i + (total - left) ** 2 / (order.length - i);
        if (value > best) {
          best = value;
          cut = { key, at: order[i - 1].x[key] };
        }
      }
    }
  }
  if (!cut) return { sharp: total > 0, pages: rows.length };
  const under = (r) => r.x[cut.key] <= cut.at;
  return { ...cut, left: fit(rows.filter(under), depth + 1), right: fit(rows.filter((r) => !under(r)), depth + 1) };
}

function useSharp(tree, x) {
  while (tree.key) tree = x[tree.key] <= tree.at ? tree.left : tree.right;
  return tree.sharp;
}

const [, , folder, out] = process.argv, dev = folder + "/dev", rows = [], groups = new Map();
for (const file of readdirSync(dev + "/ground-truth").filter((f) => f.endsWith(".json")).sort()) {
  const { url, ground_truth } = JSON.parse(readFileSync(dev + "/ground-truth/" + file, "utf8"));
  const host = URL.parse(url)?.hostname.replace(/^www\./, "") ?? "";
  if (!groups.has(host)) groups.set(host, groups.size % 5);
  const html = gunzipSync(readFileSync(dev + "/html/" + file.slice(0, -5) + ".html.gz")).toString("utf8");
  const base = readPage(html, url), less = readPage(html, url, { sharp: true });
  const truth = ground_truth?.main_content ?? "", plain = score(base.markdown, truth), sharp = score(less.markdown, truth);
  rows.push({ fold: groups.get(host), x: features(base), gain: sharp[0] - plain[0], plain, sharp });
}
if (rows.length !== 1497 || groups.size < 5 || !rows.some((r) => r.gain > 0) || !rows.some((r) => r.gain < 0))
  throw new Error("Check the development set and the two readers");
for (let fold = 0; fold < 5; fold++) {
  const tree = fit(rows.filter((r) => r.fold !== fold));
  for (const r of rows) if (r.fold === fold) r.choice = useSharp(tree, r.x) ? r.sharp : r.plain;
}
const metrics = {};
for (const kind of ["plain", "sharp", "choice"]) {
  const mean = (i) => +(rows.reduce((v, r) => v + r[kind][i], 0) / rows.length).toFixed(5);
  metrics[kind] = {
    f1: mean(0), precision: mean(1), recall: mean(2), right: rows.filter((r) => r[kind][0] >= 0.8).length,
    useSharp: rows.filter((r) => r[kind] === r.sharp).length,
  };
}
const tree = fit(rows);
console.log("Choice comparison", JSON.stringify({ pages: rows.length, hosts: groups.size, metrics }));
writeFileSync(out, JSON.stringify({ metrics, tree }, null, 2));
