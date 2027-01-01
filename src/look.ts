// A look at the raw page, beside the engine: is it a wall, and does it need a browser.
// Every pattern here runs over text a stranger wrote and has to stay one pass: each stops where the next match could begin.

/** The page without these elements and what stands in them. A tag named in a comment or in an attribute opens nothing; one that is never closed goes only when no other tag follows it. */
export function without(html: string, ...tags: string[]): string {
  const any = /<!--|<([a-z][a-z0-9:-]*)(?:[^<>"'=]+|=(?:\s*"[^"]*"|\s*'[^']*')?|["'])*(>?)/gi,
    never = new Set<string>();
  let out = "",
    from = 0;
  for (let m = any.exec(html); m; m = any.exec(html)) {
    const tag = m[1]?.toLowerCase() ?? "--";
    if ((tag !== "--" && (!m[2] || !tags.includes(tag))) || never.has(tag)) continue;
    const close = tag === "--" ? /-->/g : new RegExp(`</${tag}[^<>]*>`, "gi");
    close.lastIndex = any.lastIndex;
    const end = close.exec(html);
    if (end) {
      any.lastIndex = close.lastIndex;
      // the text of a comment stays, unless code stands in it
      if (tag === "--" && !tags.some((t) => html.slice(m.index, end.index).toLowerCase().includes(`<${t}`))) continue;
      out += html.slice(from, m.index) + " ";
      from = close.lastIndex;
    } else {
      never.add(tag);
      if (tag !== "--" && html.indexOf("<", any.lastIndex) < 0) return out + html.slice(from, m.index);
    }
  }
  return out + html.slice(from);
}

let last = { html: "", text: "" };
/** Roughly what a person sees: the page without its tags, scripts and styles. Asked several times for one page, so the last answer is kept. */
export function shownText(html: string): string {
  if (last.html !== html)
    last = {
      html,
      text: without(html, "script", "style", "noscript", "template")
        .replace(/<[^<>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim(),
    };
  return last.text;
}
export const titleOf = (html: string): string => (html.match(/<title[^<>]*>([^<]*)<\/title>/i)?.[1] ?? "").trim();

const BOT_CHECK =
  /confirm you are human|prove your humanity|is checking your connection|blocked by network security|just a moment\.\.\.|attention required|verify you are human|cf-chl|checking your browser|enable javascript and cookies to continue|captcha|access denied|request unsuccessful|robot challenge screen|checking the site connection security|pardon our interruption|you were a bot|a person or a robot|access to this page has been denied/i;
/** The word in the line that stands under every form a captcha protects; it makes no wall of a page. */
const FORM_NOTICE =
  /(?<=\b(?:protected|secured|protégé[es]?|protegid[oa]|protett[oa]|beveiligd|beschermd)\s+(?:by|par|por|da|door)\s+(?:google\s+)?)(?:re|h)captcha\b|(?:re|h)captcha\b(?=\s+geschützt)|(?<=\b(?:by|durch|par|por|da|door)\s+(?:google\s+)?)(?:re|h)captcha\b(?=[^.!?]{0,160}(?:privacy|terms|datenschutz|nutzungsbed|confidentialit|conditions|privacidad|condiciones|termini|voorwaarden))/gi;
const FEW_WORDS =
  /security verification|complete the verification|connection needs to be verified|waf blocked|site is (?:currently|temporarily) unavailable|(?:isn[’']t|not|un)\s?available (?:in|to|for|from) your (?:current )?(?:area|region|country|location)|blocked (?:from|in) your (?:area|region|country|location)/i;

/**
 * Whether the site turned a reader away: judged on what a person would see (title and visible text), never on raw HTML, for ordinary pages load a captcha for their contact
 * forms. `letters`: how much text the page gave, when that is known; with 3,000 and more only its title can still say so.
 */
export function isWall(status: number, html: string, letters = 0): boolean {
  if ([401, 403, 418, 429, 451, 503].includes(status)) return true;
  if (/http-equiv=["']?refresh[^>]+(sgcaptcha|cdn-cgi\/challenge|_incapsula_resource|captcha)/i.test(html.slice(0, 4000))) return true;
  const title = titleOf(html);
  if (letters >= 3000) return BOT_CHECK.test(title);
  let seen = shownText(html);
  if (seen.length >= 500) seen = seen.replace(FORM_NOTICE, ""); // below that the line may be all a wall says
  if (BOT_CHECK.test(title) || (seen.length < 3000 && BOT_CHECK.test(seen))) return true;
  const few = `${title} ${seen}`.replace(/[\u200B-\u200F\u2060\uFEFF]/g, "");
  return few.length < 700 && FEW_WORDS.test(few);
}

const NEEDS_JS =
  /enable javascript|requires javascript|javascript is (disabled|required)|aktivieren sie (bitte )?javascript|activez javascript/i;
const MOUNT =
  /\bid=(["']?)(?:root|__next|__nuxt|app|___gatsby|svelte|app-root|react-root|q-app)\1[\s>/]|ng-version=|<app-root|data-reactroot/i;
/** `{{ product.title }}` or `${ product.price }` where a person would read: a script was to fill it in. */
const TEMPLATE = /\{\{[^{}]{1,120}\}\}|\$\{[^{}]{1,120}\}/;
/** Whether a page has to run its scripts before there is anything to read. `letters`: how much text it gave without. */
export function needsBrowser(html: string, letters: number): boolean {
  if (letters >= 1500 || !/<script/i.test(html)) return false;
  if (html.includes("wix-warmup-data")) return false; // Wix wrote the page whole on its server
  if (NEEDS_JS.test(html.slice(0, 50_000)) || MOUNT.test(html)) return true;
  if (letters >= 500) return TEMPLATE.test(shownText(html));
  if (html.length > 20_000 && letters < html.length * 0.01) return true;
  return letters < 60 || letters < html.length * 0.03;
}
