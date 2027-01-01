// Every line of the list of signs: a text is made after each of its patterns, and the engine has to find it, under its name and with these very words. And the rules for where a sign counts.
import assert from "node:assert/strict";
import { test } from "node:test";
import { dissect, signsOf } from "../src/autopsy.ts";
import "../src/index.ts";
import { SIGNS } from "../src/signs.ts";

const LETTER: Record<string, string> = {
  word: "w",
  dash: "a",
  path: "p",
  file: "f",
  version: "1",
  number: "2",
  digit: "7",
  hex: "c",
  code: "X",
  small: "s",
  open: "o",
  quoted: "q",
  bar: "|",
  left: "(",
  brace: "{",
};
/** The texts a pattern stands for: every choice of its groups, each run with `more` letters above the least. */
function* made(pattern: string, more: number): Generator<string> {
  const group = /\(([^()]*)\)/.exec(pattern);
  if (group) {
    for (const one of group[1].split("|"))
      yield* made(pattern.slice(0, group.index) + one + pattern.slice(group.index + group[0].length), more);
    return;
  }
  yield pattern
    .replace(/^~?\^?(?:\{blank\})?|\$$/g, "")
    .replaceAll("{edge}", " ")
    .replace(/\{(\w+)(?::(\d+)-(\d*))?\}/g, (_, kind: string, least = "1", most = least) => {
      assert.ok(kind in LETTER, `{${kind}} in ${pattern}`);
      const n = Math.min(Number(least) + more, most === "" ? 99 : Number(most));
      return kind === "version" ? "1.2.3.4.5.6.7.8.9.0".slice(0, n).replace(/\.$/, "4") : LETTER[kind].repeat(n);
    });
}
const parts = new Map<string, string[][]>();
let rows: string[][] = [];
for (const line of SIGNS.split("\n").map((l) => l.trim())) {
  if (line.startsWith("[")) parts.set(line, (rows = []));
  else if (line && !line.startsWith("#")) rows.push(line.split(" | "));
}
const short = (s: string) => {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > 110 ? `${t.slice(0, 109)}…` : t;
};
const find = (o: { html?: string; headers?: Record<string, string | string[]>; record?: [string, string] }) =>
  dissect({
    headers: o.headers ?? {},
    html: o.html ?? "",
    records: o.record ? [{ type: o.record[0], name: "a.example", data: o.record[1] }] : [],
  });

test("every sign of a page is found by each of its texts, with the shortest runs and with longer ones", () => {
  const list = parts.get("[page]")!;
  assert.ok(list.length > 80);
  for (const [kind, name, ...texts] of list)
    for (const pattern of texts)
      for (const more of [0, 3])
        for (const text of made(pattern, more)) {
          const found = find({ html: `<!-- ${text} -->` }),
            own = found.filter((f) => f.kind === kind && (f.name === name || f.name.startsWith(`${name} `)));
          assert.equal(own.length, 1, `${name}: ${pattern}\n${text}\n${JSON.stringify(found)}`);
          // (another text of the same sign may begin earlier in this one, or the very same words go on)
          assert.ok(
            own[0].where.startsWith("page ") && short(`page ${text}`).includes(own[0].where.slice(5, 9)),
            `${name}: ${own[0].where}`,
          );
        }
});

test("and so is every header, cookie and name record", () => {
  for (const [kind, name, header, ...texts] of parts.get("[headers]")!)
    for (const text of texts.length ? texts.flatMap((p) => [...made(p, 1)]) : ["x"]) {
      const found = find({ headers: { [header]: text } });
      assert.ok(
        found.some((f) => f.kind === kind && f.name.startsWith(name) && f.where.startsWith(`header ${header}`)),
        `${name}: ${header}: ${text}`,
      );
    }
  for (const [kind, name, ...texts] of parts.get("[cookies]")!)
    for (const text of texts.flatMap((p) => [...made(p, 1)]))
      assert.ok(
        find({ headers: { "set-cookie": [`${text}=1; Path=/`] } }).some(
          (f) => f.kind === kind && f.name === name && f.where === `cookie ${text}`,
        ),
        `${name}: ${text}`,
      );
  for (const [part, type, form] of [
    ["[mx]", "MX", "1 x."],
    ["[ns]", "NS", "ns1."],
    ["[alias]", "CNAME", "x."],
    ["[sends]", "TXT", "v=spf1 include:x."],
    ["[proof]", "TXT", ""],
  ])
    for (const [kind, name, ...texts] of parts.get(part)!)
      for (const text of texts.flatMap((p) => [...made(p, 1)])) {
        const found = find({ record: [type, form + text] });
        assert.ok(
          found.some((f) => f.kind === kind && f.name === name),
          `${part} ${name}: ${form}${text}\n${JSON.stringify(found)}`,
        );
      }
});

const names = (html: string) => find({ html }).map((f) => f.name);

test("what a page speaks of is no sign of it: only its tags, comments, scripts and styles count", () => {
  assert.deepEqual(
    names(
      "<p>We compare js.stripe.com with hcaptcha.com/1</p><a href='https://js.stripe.com/v3'>x</a><script type='application/ld+json'>{\"about\":\"js.stripe.com\"}</script>",
    ),
    [],
  );
  for (const page of [
    "<script src='https://js.stripe.com/v3'></script>",
    "<!-- js.stripe.com -->",
    "<style>@import 'js.stripe.com'</style>",
    "<a href='/' data-x='js.stripe.com'>x</a>",
    "<script>load('js.stripe.com')",
  ])
    assert.deepEqual(names(page), ["Stripe"], page);
});

test("a version is told behind the name, also when only a later place tells it", () => {
  assert.deepEqual(names("<script src='/js/jquery.min.js'></script><script src='/js/jquery-3.7.1.min.js'></script>"), ["jQuery 3.7.1"]);
  assert.deepEqual(
    find({ headers: { server: "nginx/1.25.3" } }).map((f) => [f.name, f.where]),
    [["nginx 1.25.3", "header server: nginx/1.25.3"]],
  );
});

test("who made a page: its name and its version, in place of a sign of the same name", () => {
  const made = (by: string, more = "") =>
    find({ html: `<html><head><meta name="generator" content="${by}"></head><body>${more}</body></html>` }).map((f) => f.name);
  assert.deepEqual(
    made("WordPress 6.4.2", "<link href='/wp-content/themes/x/style.css'>").filter((n) => /wordpress/i.test(n)),
    ["WordPress 6.4.2"],
  );
  assert.deepEqual(made("Powered by WPBakery Page Builder - drag and drop page builder for WordPress."), ["WPBakery Page Builder"]);
  assert.deepEqual(made("WPML ver:4.6.15 stt:1,4;"), ["WPML 4.6.15"]);
});

test("every plugin of a page by its folder, each once, under the name that people know", () => {
  const found = find({
    html: "<link href='/wp-content/plugins/woocommerce/a.css'><link href='/wp-content/plugins/woocommerce/b.css'><script src='/wp-content/plugins/my-own-thing/x.js'></script>",
  });
  assert.deepEqual(
    found.filter((f) => f.kind === "plugin").map((f) => f.name),
    ["WooCommerce", "My Own Thing"],
  );
});

test("the services that a policy lets in are named, and the policy as the place", () => {
  assert.deepEqual(find({ headers: { "content-security-policy": "script-src 'self' https://js.stripe.com" } }), [
    { kind: "payments", name: "Stripe", where: "header content-security-policy: js.stripe.com" },
  ]);
});

test("the signs can be looked for in a text that is no page", () => {
  assert.deepEqual(signsOf('const s = "https://js.stripe.com/v3"', "script /app.js"), [
    { kind: "payments", name: "Stripe", where: "script /app.js js.stripe.com" },
  ]);
});
