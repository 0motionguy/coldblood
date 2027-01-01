// robots.txt as RFC 9309 has it: the longest rule wins, Allow wins a tie, "*" speaks when nobody names us. The sealed engine takes the file apart, and the sitemaps too
// (engine/site/files.blood). Rules are matched piece by piece and not as a pattern, so that a rule costs no more than the length of the path.
import { LARGE_WORK, site } from "./engine.ts";

type Rule = { allow: boolean; n: number; anchored: boolean; first: string; rest: string[]; end?: string };
type Group = { agents: string[]; rules: Rule[]; delay?: number };
export type Robots = {
  groups: Group[];
  sitemaps: string[];
  /** Nobody may crawl: the file could not be served (HTTP 5xx). */ closed: boolean;
};

function rule(allow: boolean, pattern: string): Rule {
  if (pattern.length > 2000) pattern = "";
  const anchored = pattern.endsWith("$"),
    [first, ...rest] = (anchored ? pattern.slice(0, -1) : pattern).split("*");
  return { allow, n: pattern.length, anchored, first, end: anchored ? rest.pop() : undefined, rest };
}
function fits({ anchored, first, rest, end }: Rule, path: string): boolean {
  if (!path.startsWith(first)) return false;
  let at = first.length;
  for (const piece of rest) {
    const found = path.indexOf(piece, at);
    if (found < 0) return false;
    at = found + piece.length;
  }
  return !anchored || (end === undefined ? at === path.length : path.endsWith(end) && path.length - end.length >= at);
}
export function parseRobots(text: string): Robots {
  const said = site((e, at, room, bytes) => e.site_robots(at, room, bytes), text) as {
    groups: { agents: string[]; rules: [boolean, string][]; delays: string[] }[];
    sitemaps: string[];
  };
  const groups = said.groups.map(({ agents, rules, delays }): Group => {
    const delay = delays.map(Number).findLast((n) => n > 0);
    return { agents, rules: rules.map(([allow, path]) => rule(allow, path)), ...(delay ? { delay } : {}) };
  });
  return { groups, sitemaps: said.sitemaps, closed: false };
}
/** The addresses in a sitemap, or in an index of sitemaps; null when the text is neither. */
export const listed = (xml: string) =>
  site((e, at, room, bytes) => e.site_sitemap(at, room, bytes), xml, "", LARGE_WORK) as { index: boolean; urls: string[] } | null;
const ours = (r: Robots, name: string) => {
  const named = r.groups.filter((g) => g.agents.includes(name.toLowerCase()));
  return named.length ? named : r.groups.filter((g) => g.agents.includes("*"));
};
/** Whether `name` may read this path (with its query). */
export function mayRead(r: Robots, name: string, path: string): boolean {
  if (r.closed) return false;
  let best: Rule | undefined;
  for (const g of ours(r, name))
    for (const x of g.rules) if (x.n && (!best || x.n > best.n || (x.n === best.n && x.allow)) && fits(x, path)) best = x;
  return best?.allow !== false;
}
/** The seconds a site wants between two requests, if it says so. */
export const delayOf = (r: Robots, name: string): number => Math.max(0, ...ours(r, name).map((g) => g.delay ?? 0));
