// One answer of a site looked at: its page, whether it is a wall, and whether it waits for its scripts.
import { look } from "./look.ts";
import { readCounted, type Page, type PageOptions } from "./page.ts";

export type Seen = { page: Page; /** How many letters a person would read there. */ letters: number; wall: boolean; empty: boolean };
/** `html`: its text, or its UTF-8. */
export function seen(html: string | Uint8Array, url: string, status: number, o: PageOptions = {}): Seen {
  const { page, letters } = readCounted(html, url, o);
  return { page, letters, ...look(html, status, letters) };
}
