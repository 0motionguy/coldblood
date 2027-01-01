// A look at the raw page, beside reading it: is it a wall, and does it need a browser. The engine does both (engine/page/extract/look.blood).
import { pageCheck, pageLook, pageShown } from "./engine.ts";

const WALL = 1,
  EMPTY = 2,
  TURNED_AWAY = [401, 403, 418, 429, 451, 503];
/** `wall`: the site turned a reader away; `empty`: its scripts have to run before there is anything to read. A page that was made to break the engine is neither. */
export function look(html: string | Uint8Array, status: number, letters: number): { wall: boolean; empty: boolean } {
  let said = 0;
  try {
    said = pageLook(html, letters);
  } catch {
    /* it is read as it is */
  }
  return { wall: TURNED_AWAY.includes(status) || (said & WALL) > 0, empty: (said & EMPTY) > 0 };
}
/**
 * Whether the site turned a reader away: judged on what a person would see (title and visible text), never on raw HTML, for ordinary pages load a captcha for their contact
 * forms. `letters`: how much text the page gave, when that is known; with 3,000 and more only its title can still say so.
 */
export const isWall = (status: number, html: string | Uint8Array, letters = 0): boolean => look(html, status, letters).wall;
/** A check that a browser passes by running it: the page comes behind it, nobody has to do anything. `title` and `text` as a person sees them. */
export const isCheck = (title: string, text: string): boolean => pageCheck(title, text) === 1;
/** Whether a page has to run its scripts before there is anything to read. `letters`: how much text it gave without. */
export const needsBrowser = (html: string | Uint8Array, letters: number): boolean => look(html, 200, letters).empty;
/** The title, and roughly what a person sees: the page without its tags, scripts and styles. Nothing when the engine cannot look at it either. */
export function shown(html: string): { title: string; text: string } {
  try {
    const [title, text] = pageShown(html);
    return { title, text };
  } catch {
    return { title: "", text: "" };
  }
}
