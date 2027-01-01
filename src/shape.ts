// What an answer looks like, without telling what stands in it: names of fields and kinds of values.
const KEYS = 25;
/** Letters and digits that a machine made: as the name of a field it is somebody's number or key. */
const made = (k: string) => k.length > 19 && (k.match(/\d/g) ?? []).length > 3;
/** Pure: `{ total: number, items: [24 × { id: number, name: text }] }`, three levels deep. Of a list the first few entries speak for all. */
export function shapeOf(v: unknown, depth = 3): string {
  if (Array.isArray(v)) {
    if (!v.length) return "[]";
    const some = v.slice(0, 5),
      like = some.every((x) => x && typeof x === "object" && !Array.isArray(x)) ? Object.assign({}, ...some.toReversed()) : some[0];
    return `[${v.length} × ${depth ? shapeOf(like, depth - 1) : "…"}]`;
  }
  if (v && typeof v === "object") {
    const keys = Object.keys(v),
      of = (k: string) => shapeOf((v as Record<string, unknown>)[k], depth - 1);
    if (!keys.length) return "{}";
    if (!depth) return "{…}";
    if (keys.length > 5 && keys.slice(0, 50).every((k) => /^(?:\d+|[0-9a-f]{8}[0-9a-f-]*)$/i.test(k)))
      return `{ ${keys.length} by number or id: ${of(keys[0])} }`;
    return `{ ${keys
      .slice(0, KEYS)
      .map((k) => `${made(k) ? "***" : k.slice(0, 60)}: ${of(k)}`)
      .join(", ")}${keys.length > KEYS ? `, and ${keys.length - KEYS} more` : ""} }`;
  }
  if (typeof v === "string") return /^\d{4}-\d\d-\d\d(?:T|$)/.test(v) ? "date" : /^https?:\/\//.test(v) ? "address" : "text";
  return v === null ? "null" : typeof v === "boolean" ? "yes or no" : typeof v;
}
/** The shape of a text that is JSON, also behind the few letters some put before it; nothing for any other text. */
export function shapeOfText(text: string, most = 800): string | undefined {
  const json = text.replace(/^(?:\)\]\}',?|\d{1,4}(?=[[{])|for\s?\(;;\);)\s*/, "");
  if (!/^\s*[[{]/.test(json)) return undefined;
  try {
    const shape = shapeOf(JSON.parse(json));
    return shape.length > most ? `${shape.slice(0, most - 1)}…` : shape;
  } catch {
    return undefined;
  }
}
