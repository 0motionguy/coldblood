// One answer of a site looked at: its page, whether it is a wall, and whether it waits for its scripts.
import { isWall, needsBrowser, titleOf } from "./look.ts";
import { readCounted, type Page, type PageOptions } from "./page.ts";

export type Seen = { page: Page; /** How many letters a person would read there. */ letters: number; wall: boolean; empty: boolean };
/** `html`: its text, or its UTF-8. */
export function seen(html: string | Uint8Array, url: string, status: number, o: PageOptions = {}): Seen {
  const { page, letters } = readCounted(html, url, o),
    text = typeof html === "string" ? html : lookedAt(html, letters);
  return { page, letters, wall: isWall(status, text, letters), empty: needsBrowser(text, letters) };
}
const dec = new TextDecoder();
/** What those two look at. Of a page with plenty to read that is its head, as far as the title: turning all of it into text would cost a tenth of what reading it did. */
function lookedAt(html: Uint8Array, letters: number): string {
  const head = letters >= 3000 ? dec.decode(html.subarray(0, 65_536)) : "";
  return titleOf(head) ? head : dec.decode(html);
}
