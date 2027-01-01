// A table of the page's text, put in order by one of its columns: a model should not have to compare a thousand rows for "the five largest". What cannot be read for certain is
// not guessed: a row without a number is counted and said, amounts in different units and dates that can be read two ways are not put in order at all.
import type { View } from "./drive.ts";

const TIMES: Record<string, number> = {
  k: 1e3,
  thousand: 1e3,
  m: 1e6,
  mn: 1e6,
  million: 1e6,
  b: 1e9,
  bn: 1e9,
  billion: 1e9,
  t: 1e12,
  trillion: 1e12,
};
/** Units, each of one kind and so many of its smallest: only amounts of one kind are compared. */
const UNITS = new Map<string, [kind: string, of: number]>(
  Object.entries({
    size: { kb: 1e3, kib: 1024, mb: 1e6, mib: 1024 ** 2, gb: 1e9, gib: 1024 ** 3, tb: 1e12, tib: 1024 ** 4, pb: 1e15 },
    time: {
      ns: 1e-9,
      µs: 1e-6,
      μs: 1e-6,
      us: 1e-6,
      ms: 1e-3,
      s: 1,
      sec: 1,
      second: 1,
      min: 60,
      minute: 60,
      h: 3_600,
      hr: 3_600,
      hour: 3_600,
      day: 86_400,
      week: 604_800,
      month: 2_629_800,
      year: 31_557_600,
    },
    frequency: { hz: 1, khz: 1e3, mhz: 1e6, ghz: 1e9 },
    weight: { mg: 1e-3, g: 1, kg: 1e3, oz: 28.35, lb: 453.6 },
    length: { mm: 1e-3, cm: 0.01, ft: 0.3048, km: 1e3, mile: 1_609.3, mi: 1_609.3 },
    power: { w: 1, kw: 1e3, mw: 1e6, gw: 1e9 },
    "%": { "%": 1 },
    $: { $: 1, usd: 1 },
    "€": { "€": 1, eur: 1 },
    "£": { "£": 1, gbp: 1 },
    "¥": { "¥": 1, jpy: 1, cny: 1 },
    "₹": { "₹": 1, inr: 1 },
    chf: { chf: 1 },
  }).flatMap(([kind, all]) => Object.entries(all).map(([unit, of]): [string, [string, number]] => [unit, [kind, of]])),
);
const MONEY = /^[$€£¥₹]$|^chf$/;
/** The months as they are written in English, German, French, Spanish, Italian, Portuguese, Dutch and Swedish, without their accents. */
const MONTHS = new Map(
  [
    "january jan januar janner janvier janv enero ene gennaio gen janeiro januari",
    "february feb februar feber fevrier fevr febrero febbraio fevereiro fev februari",
    "march mar marz mrz mars marzo marco maart mrt",
    "april apr avril avr abril abr aprile",
    "may mai mayo maggio mag maio mei maj",
    "june jun juni juin junio giugno giu junho",
    "july jul juli juillet juil julio luglio lug julho",
    "august aug aout agosto ago augustus augusti",
    "september sept sep septembre septiembre setiembre settembre set setembro",
    "october oct oktober okt octobre octubre ottobre ott outubro out",
    "november nov novembre noviembre novembro",
    "december dec dezember dez decembre diciembre dic dicembre dezembro",
  ].flatMap((names, i) => names.split(" ").map((name): [string, number] => [name, i + 1])),
);
const monthOf = (word: string) => MONTHS.get(word.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase());
/** "15. März 2024", "15 de marzo de 2024", "1er août 2024", "15-Jan-2026"; and "March 2, 2026", "Mai 2026". */
const DAY_FIRST =
    /(?<![\p{L}\d])(\d{1,2})(?:st|nd|rd|th|er|[.ºª])?[\s/-]{0,2}(?:(?:de|of)\s)?(\p{L}{3,14})[.,]{0,2}[\s/-]{0,2}(?:del?\s)?((?:19|20|21)\d\d)(?!\d)/iu,
  MONTH_FIRST = /(?<!\p{L})(\p{L}{3,14})\.?\s(?:(\d{1,2})(?:st|nd|rd|th)?,?\s)?((?:19|20|21)\d\d)(?!\d)/iu;
/** A day without its year is no number and no day that could be put in order. (Words that mean something else beside a number are left out: "3 out of 5".) */
const noYear = (cell: string) =>
  [...cell.matchAll(/\d(?:st|nd|rd|th|er|[.ºª])?\s(?:de\s)?(\p{L}{3,14})(?!\p{L})|(?<!\p{L})(\p{L}{3,14})\.?\s\d{1,2}(?!\d)/giu)].some(
    (m) => {
      const word = m[1] ?? m[2];
      return monthOf(word) && !/^(?:out|set|mag|gen|ago|lug|ott)$/i.test(word);
    },
  );

type Amount = {
  /** As written, without its unit. */ said: string;
  sign: number;
  times: number;
  kind: string;
  /** "5 m": millions, or metres. */ letter: boolean;
  /** The whole cell stands in brackets: as bookkeepers write less than nothing, or how often something was rated. */ brackets: boolean;
};
/** The first amount of a cell in its parts. The number itself can only be read beside the others of its column: "1.299" is one thing beside "89,95" and another one beside "2.5". */
function amountOf(cell: string): Amount | undefined {
  const at = cell.search(/\d/),
    before = cell.slice(0, at),
    rest = cell.slice(at);
  if (at < 0 || noYear(cell)) return undefined;
  const clock = /^\D{0,3}(\d{1,3}):(\d\d)(?::(\d\d))?(?!\d)/.exec(cell);
  if (clock)
    return /[ap]\.?m/i.test(cell)
      ? undefined
      : {
          said: String(
            clock
              .slice(1)
              .filter(Boolean)
              .reduce((n, x) => n * 60 + Number(x), 0),
          ),
          sign: 1,
          times: 1,
          kind: "clock",
          letter: false,
          brackets: false,
        };
  const digits = /^(?:\d{1,3}(?:[ \u00a0\u2009\u202f'’]\d{3})+(?!\d)(?:[.,]\d+)?|\d[\d.,]*)/.exec(rest)![0].replace(/[.,]+$/, ""),
    behind = rest.slice(digits.length),
    said = /(?:^|[\s$€£¥₹+−–-])\.$/.test(before) ? `0.${digits}` : digits;
  if (/^\s?(?:d|h|m|hrs?|mins?|days?|hours?|minutes?)\s?\d/i.test(behind)) return undefined; // "5m 30s"
  const word = /^\s?(thousand|million|billion|trillion|bn|mn|[kmbt])(?!\p{L})/iu.exec(behind)?.[1].toLowerCase(),
    unit = /^\s?(\p{L}{1,12}|[%$€£¥₹])/u.exec(word ? behind.replace(/^\s?\p{L}+/u, "") : behind)?.[1].toLowerCase() ?? "";
  const [kind, of] = UNITS.get(unit) ??
    UNITS.get(unit.replace(/s$/, "")) ??
    UNITS.get(/([$€£¥₹]|chf|usd|eur|gbp)\s?$/i.exec(before)?.[1].toLowerCase() ?? "") ?? ["", 1];
  // (a minus of any kind, or an arrow down; the lines in "COVID-19" and "Team - 5 seats" are none)
  const less = /(?:^|[^\p{L}\d])[-−–][$€£¥₹]?$|^[-−–]\s?[$€£¥₹]?\s?$|[▼↓↘]\s?[$€£¥₹]?\s?$/u.test(before);
  return {
    said,
    sign: less ? -1 : 1,
    times: (word ? TIMES[word] : 1) * of,
    kind,
    letter: word?.length === 1,
    brackets: /^\s*[$€£¥₹]?\s?\([^()\p{L}]*\)\s*%?$/u.test(cell),
  };
}
/** The numbers of a column: whether "." or "," stands before decimals is told by all its cells together. `guessed`: one of which nothing tells it. */
function numbers(all: (string | undefined)[]): { n: (number | undefined)[]; guessed?: string } {
  const plain = all.map((s) => s?.replace(/[ \u00a0\u2009\u202f'’]/g, "")),
    one = /^(\d*)([.,])(\d+)$/,
    decimal = new Set<string>();
  for (const s of plain) {
    const m = s && one.exec(s),
      both = s && /^[\d.,]*([.,])\d+$/.exec(s);
    if (m ? m[3].length !== 3 || m[1].length > 3 || /^0?$/.test(m[1]) : both && s!.indexOf(both[1]) === s!.lastIndexOf(both[1]))
      decimal.add(m ? m[2] : (both as RegExpExecArray)[1]);
  }
  const n = plain.map((s) => {
    if (s === undefined) return undefined;
    if (/^\d+$/.test(s)) return Number(s);
    const m = one.exec(s);
    if (m)
      return m[3].length === 3 && m[1].length < 4 && !/^0?$/.test(m[1]) && !decimal.has(m[2])
        ? Number(m[1] + m[3])
        : Number(`${m[1]}.${m[3]}`);
    // groups of three (in India of two), and perhaps decimals behind the other sign; anything else is a version, an address or a list
    const g = /^\d{1,3}(?:,\d{2,3})*,\d{3}(\.\d+)?$/.exec(s) ?? /^\d{1,3}(?:\.\d{3})+(,\d+)?$/.exec(s);
    return g ? Number(s.slice(0, s.length - (g[1]?.length ?? 0)).replace(/[.,]/g, "") + (g[1] ?? "").replace(",", ".")) : undefined;
  });
  const point =
    plain.some((s) => s && /\.\d{3}\.|\.\d{3},/.test(s)) || decimal.has(",")
      ? -1
      : plain.findIndex((s, i) => s && /^[1-9]\d{0,2}\.\d{3}$/.test(s) && n[i]! >= 1_000);
  return { n, ...(point >= 0 && plain.some((s) => s && /^\d+$/.test(s)) && { guessed: `"${plain[point]}" read as ${n[point]}` }) };
}
/** A day as a number, or undefined; in words why one cannot be read for certain ("3/4/2026", a month in another language). `dayFirst`: what the column says about such days. */
function dayOf(cell: string, dayFirst: boolean | undefined): number | string | undefined {
  const clock = /(?<!\d)(\d{1,2}):(\d\d)(?::\d\d)?\s?([ap]\.?m)?/i.exec(cell),
    late = clock
      ? ((clock[3] ? (Number(clock[1]) % 12) + (/^p/i.test(clock[3]) ? 12 : 0) : Number(clock[1])) * 60 + Number(clock[2])) * 60_000
      : 0,
    on = (y: string, m: number, d: string | undefined) =>
      m >= 1 && m <= 12 && Number(d ?? 1) <= 31 ? Date.UTC(Number(y), m - 1, Number(d ?? 1)) + late : undefined;
  const ago = /(\d{1,4}|an?)\s(second|minute|hour|day|week|month|year)s?\sago/i.exec(cell);
  if (ago) return -(Number(ago[1]) || 1) * UNITS.get(ago[2].toLowerCase())![1] * 1_000 + Math.floor(Date.now() / 60_000) * 60_000;
  let m = /(?<!\d)((?:19|20|21)\d\d)(?:([-/.])(\d{1,2})\2(\d{1,2})|(-)(\d\d))(?!\d)/.exec(cell);
  if (m) return on(m[1], Number(m[3] ?? m[6]), m[4]);
  if ((m = /(?<!\d)(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4})(?!\d)/.exec(cell))) return on(m[3], Number(m[2]), m[1]);
  if ((m = /(?<!\d)(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?!\d)/.exec(cell)))
    return dayFirst === undefined
      ? "can be read two ways (day or month first)"
      : dayFirst
        ? on(m[3], Number(m[2]), m[1])
        : on(m[3], Number(m[1]), m[2]);
  const [, day, month, year] = DAY_FIRST.exec(cell) ?? [undefined, ...(([, a, b, c]) => [b, a, c])(MONTH_FIRST.exec(cell) ?? [])],
    which = month && monthOf(month);
  if (which) return on(year!, which, day);
  return day && month && !Object.hasOwn(TIMES, month.toLowerCase()) && !UNITS.has(month.toLowerCase().replace(/s$/, ""))
    ? `have a month that is not known here ("${month}")`
    : undefined;
}

/** What stands in a row, without the numbers of its controls. (Every part has a limit: a page that is made for it must not keep the program busy.) */
const told = (line: string): string =>
  line.replace(/\[\d{1,6} [^"\][]{1,60}(?:"([^"]{0,400})"[^\][]{0,400})?\]/g, (_, name?: string) => name ?? "");
/** Pure: a table that has such a column, its rows by the amounts or the days in it, the largest first; with "-" before the column's name the smallest first. `from`: the line to
 *  look from, or a control in the table's head; when nothing is there, the first such table of the page. A column of exactly that name goes before one that only holds the word. */
export function ordered(v: Pick<View, "lines">, column: string, from = 1): string | undefined {
  const up = column.startsWith("-"),
    low = column.replace(/^-/, "").trim().toLowerCase(),
    rows = v.lines.map((l) =>
      l.includes(" | ")
        ? told(l)
            .split(" | ")
            .map((c) => c.trim().slice(0, 200))
        : undefined,
    );
  if (!low) return undefined;
  const place = (row: string[]) => {
    const names = row.map((c) => c.toLowerCase()),
      same = names.indexOf(low);
    return same >= 0 ? same : names.findIndex((c) => c.includes(low));
  };
  const near = v.lines.findIndex((l) => l.includes(`[${from} `)),
    heads = rows
      .flatMap((r, i) => {
        const k = r ? place(r) : -1;
        return k < 0 ? [] : [{ i, k, rank: (i === near ? 8 : 0) + (i >= from - 1 ? 4 : 0) + (r![k].toLowerCase() === low ? 2 : 0) }];
      })
      .sort((a, b) => b.rank - a.rank || a.i - b.i);
  let empty: string | undefined;
  for (const { i: head, k } of heads.slice(0, 20)) {
    const wide = rows[head]!.length,
      body: { i: number; cell: string }[] = [],
      odd: number[] = [];
    for (let i = head + 1; i < rows.length && body.length < 20_000; i++) {
      const r = rows[i],
        next = rows[i + 1];
      if (r) {
        if (r.length === wide) body.push({ i, cell: r[k] });
        else odd.push(i + 1);
      }
      // (behind a line that is no row it is the same table only when a row of the same width comes, with an amount in this column: not the head of the next one)
      else if (!(next && next.length === wide && /\d/.test(next[k]))) break;
    }
    if (!body.length) continue;
    const slashed = body.map((b) => /(?<!\d)(\d{1,2})[/-](\d{1,2})[/-]\d{4}(?!\d)/.exec(b.cell)),
      over = (n: 1 | 2) => slashed.some((m) => m && Number(m[n]) > 12),
      dayFirst = over(1) === over(2) ? undefined : over(1);
    const days = body.map((b) => dayOf(b.cell, dayFirst)),
      said = `The table on line ${head + 1}`,
      name = rows[head]![k];
    const unsure = days.find((d) => typeof d === "string");
    if (unsure) return `${said}: the days under "${name}" ${unsure}, so they are not put in order.`;
    const byDay = days.filter((d) => d !== undefined).length * 2 >= body.length,
      amounts = byDay ? [] : body.map((b, x) => (days[x] === undefined ? amountOf(b.cell) : undefined)),
      owed = amounts.some((a) => a && !a.brackets);
    const kinds = [...new Set(amounts.flatMap((a) => (a?.kind ? [a.kind] : [])))],
      mixed = kinds.length > 1 || (kinds.some((x) => x !== "%" && !MONEY.test(x)) && amounts.some((a) => a?.letter));
    if (mixed) return `${said}: the amounts under "${name}" have different units, so they are not put in order.`;
    const read = numbers(amounts.map((a) => a?.said)),
      n = byDay
        ? (days as (number | undefined)[])
        : read.n.map((x, i) =>
            x === undefined ? undefined : x * (owed && amounts[i]!.brackets ? -1 : amounts[i]!.sign) * amounts[i]!.times,
          );
    const known = body.flatMap((b, x) => (n[x] === undefined ? [] : [{ i: b.i, n: n[x]! }])).sort((a, b) => (up ? a.n - b.n : b.n - a.n)),
      rest = body.length - known.length,
      line = (i: number) => told(v.lines[i].slice(0, 4_000)).replace(/\s+/g, " ").slice(0, 300);
    if (!known.length) {
      empty ??= `${said} has a column "${name}", but nothing in it can be read as a number or a day.`;
      continue;
    }
    const notes = [
      rest && `${rest} more ha${rest === 1 ? "s" : "ve"} no ${byDay ? "day" : "number"} there that can be read`,
      odd.length &&
        `${odd.length} row${odd.length === 1 ? "" : "s"} with fewer or more cells ${odd.length === 1 ? "is" : "are"} left out, line ${odd.slice(0, 5).join(", ")}${odd.length > 5 ? " and others" : ""}`,
      read.guessed,
    ]
      .filter(Boolean)
      .join("; ");
    return `${said}, its ${known.length} rows by "${name}", the ${byDay ? (up ? "oldest" : "newest") : up ? "smallest" : "largest"} first${notes && ` (${notes})`}:\n${line(head)}\n${known
      .slice(0, 15)
      .map((r) => `${r.i + 1}: ${line(r.i)}`)
      .join("\n")}${known.length > 15 ? `\nand ${known.length - 15} more` : ""}`;
  }
  return empty;
}
