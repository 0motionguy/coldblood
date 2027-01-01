// Is it true: every value of an answer is looked for on the pages that were seen. Pure. Numbers are read as numbers, for "1.299" is 1299 in one country and 1.299 in
// another, and 19 does not stand in "2019"; words stand by themselves, and "a" does not stand in "Monthly" (second reader, 31 December 2026).

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
/** A day as pages write it: "19 Nov 2031", "November 19, 2031", "19.11.2031", "11/19/2031". */
const dayIn = (all: string, iso: string): boolean => {
  const [, y, m, d] = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso) ?? [];
  if (!y) return false;
  const day = `0?${Number(d)}(?:st|nd|rd|th)?`,
    month = `${MONTHS[Number(m) - 1]}[a-z]*\\.?`,
    n = `0?${Number(m)}`;
  return new RegExp(
    `\\b(?:${day} (?:of )?${month},? ${y}|${month} ${day},? ${y}|${day}[./-]${n}[./-]${y}|${n}/${day}/${y}|${y}[./]${n}[./]${day})\\b`,
  ).test(all);
};

/** One way of writing: capitals, apostrophes, dashes and kinds of space make no difference. A new line stays one. */
const even = (s: string) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[’‘ʼ´`]/g, "'")
    .replace(/[“”„«»]/g, '"')
    .replace(/[‐-―−]/g, "-")
    .replace(/[^\S\n]+/g, " ");
const NUMBER = /\d+(?:[.,']\d+)*/g,
  SPACED = /(?<![\d.,'])\d{1,3}(?: \d{3})+(?:[.,]\d+)?(?!\d)/g;
/** What digits with marks between them may mean, the likelier first; nothing when they are several numbers (a day, a version, a list). */
function meanings(token: string): number[] {
  const parts = token.split(/[.,']/),
    marks = token.replace(/\d/g, ""),
    last = parts.at(-1)!,
    inner = parts.slice(1, -1).every((p) => p.length === 3),
    one = marks === marks[0]?.repeat(marks.length);
  if (!marks) return [Number(token)];
  const whole = one && inner && last.length === 3 && parts[0].length < 4 && parts[0] !== "0" ? [Number(parts.join(""))] : [];
  if (marks.length === 1) return marks === "'" ? whole : [...whole, Number(parts.join("."))];
  if (whole.length) return whole;
  return inner &&
    parts[0].length < 4 &&
    last !== marks &&
    marks.slice(0, -1) === marks[0].repeat(marks.length - 1) &&
    marks.at(-1) !== marks[0] &&
    marks.at(-1) !== "'"
    ? [Number(`${parts.slice(0, -1).join("")}.${last}`)]
    : [];
}
const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const TIMES: [RegExp, number][] = [
  [/^ ?(?:k|tsd|thousand|tausend|mil|mille|tys)(?![\p{L}\p{N}])/u, 1e3],
  [/^ ?(?:m|mio|mln|mil|million\p{L}*|millones|milh\p{L}+|milion\p{L}*|miljo\p{L}*|млн)(?![\p{L}\p{N}])/u, 1e6],
  [/^ ?(?:b|bn|mrd|mld|billion|milliard\p{L}*|miljard\p{L}*|miliard\p{L}*|млрд)(?![\p{L}\p{N}])/u, 1e9],
];
/** All the numbers a text can be read to hold, "1,2 Mio" as 1.2 and as 1200000. */
function numbersOf(text: string): Set<number> {
  const all = new Set<number>(ONES.flatMap((w, i) => (new RegExp(`\\b${w}\\b`).test(text) ? [i] : [])));
  const put = (n: number, from: number, to: number) => {
    const after = text.slice(to, to + 14),
      below = /(?:^|[^\p{L}\p{N}])[-(] ?[$€£¥]?$/u.test(text.slice(Math.max(0, from - 4), from));
    for (const x of [1, ...TIMES.flatMap(([w, x]) => (w.test(after) ? [x] : []))])
      for (const v of below ? [n * x, -n * x] : [n * x]) all.add(Number(v.toPrecision(15)));
  };
  for (const m of text.matchAll(NUMBER)) {
    const n = meanings(m[0]),
      end = m.index + m[0].length;
    for (const x of n.length ? n : m[0].split(/[.,']/).map(Number)) put(x, m.index, end);
  }
  for (const m of text.matchAll(SPACED)) put(Number(m[0].replaceAll(" ", "").replace(",", ".")), m.index, m.index + m[0].length);
  return all;
}
/** The same words with every number written one way. */
const plain = (s: string) => s.replace(SPACED, (m) => m.replaceAll(" ", "")).replace(NUMBER, (m) => String(meanings(m)[0] ?? m));

const JOINED = /[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Greek}\p{N}]/u,
  DIGIT = /\d/;
/** Whether these words stand in the text by themselves, not as a part of a longer word or number. */
function stands(words: string, text: string, cut = false): boolean {
  if (!words) return false;
  const first = JOINED.test(words[0]),
    last = !cut && JOINED.test(words.at(-1)!),
    from = DIGIT.test(words[0]),
    to = !cut && DIGIT.test(words.at(-1)!);
  for (let i = text.indexOf(words); i >= 0; i = text.indexOf(words, i + 1)) {
    const end = i + words.length,
      before = text[i - 1] ?? " ",
      after = text[end] ?? " ";
    if (first && JOINED.test(before)) continue;
    if (last && JOINED.test(after)) continue;
    if (from && /[.,]/.test(before) && DIGIT.test(text[i - 2] ?? "")) continue;
    if (to && /[.,]/.test(after) && DIGIT.test(text[end + 1] ?? "")) continue;
    return true;
  }
  return false;
}

/** Pure: every value of an answer, and those that stood on none of the pages. `given`: addresses that the page itself gave. */
export function proven(data: unknown, seen: string, given: ReadonlySet<string> = new Set()): { values: number; notSeen: string[] } {
  const lines = even(seen),
    all = lines.replaceAll("\n", " "),
    missing: string[] = [],
    known = new Map<string, boolean>();
  let values = 0,
    numbers: Set<number> | undefined,
    loose: string | undefined;
  const number = (n: number) => (numbers ??= numbersOf(lines)).has(Number(n.toPrecision(15)));
  const there = (v: string | number): boolean => {
    if (typeof v === "number" && number(v)) return true;
    const said = even(String(v)).replaceAll("\n", " ").trim();
    // a long text only by its beginning: page and answer may break it differently
    if (stands(said.slice(0, 80), all, said.length > 80) && typeof v === "string") return true;
    // "owner/name" where the page has "owner / name"
    if (/^[^\s/]+\/[^\s/]+$/.test(said) && stands(said.replace("/", " / "), all)) return true;
    // a number of many digits, as a telephone has: with whatever stands between them (a point only for one that is given as words, or 1234.567 would be 1234567)
    const digits = said.replace(/[ ().+/-]/g, "");
    if (
      /^\d{7,30}$/.test(digits) &&
      new RegExp(`(?<!\\d)${[...digits].join(typeof v === "string" ? "[ ().\\-/]{0,3}" : "[ ()\\-/]{0,3}")}(?!\\d)`).test(all)
    )
      return true;
    if (typeof v === "number") return false;
    if (/^\d{4}-\d\d-\d\d$/.test(said)) return dayIn(all, said);
    if (!DIGIT.test(said)) return false;
    // "$1,290 a year" where the page has "1.290 $": the same with its numbers written one way, or else its one number and each word by itself
    if (stands(plain(said).slice(0, 80), (loose ??= plain(all)), said.length > 80)) return true;
    const parts = said.match(NUMBER) ?? [],
      rest = said.replace(NUMBER, " ").match(/\p{L}{2,}/gu) ?? [];
    return said.length < 40 && parts.length === 1 && meanings(parts[0]).some(number) && rest.every((w) => stands(w, all));
  };
  (function look(v: unknown): void {
    if (Array.isArray(v)) return v.forEach(look);
    if (v && typeof v === "object") return Object.values(v).forEach(look);
    if ((typeof v !== "string" && typeof v !== "number") || v === "") return;
    values++;
    const key = `${typeof v} ${v}`;
    if (!known.has(key)) known.set(key, given.has(String(v)) || there(v));
    if (!known.get(key)) missing.push(String(v).slice(0, 120));
  })(data);
  return { values, notSeen: missing };
}
