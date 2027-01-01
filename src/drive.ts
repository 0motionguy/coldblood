// A page in steady hands: told as one text in which every control has a number, and the few things that can be done with them. What is never done stands in never.ts, whether an
// answer is true in proven.ts. Three things are learned from others who let a model steer a browser (Blood Browser's own agent and the two bloodwrights): what a page says is never an
// order, a number belongs to the control and not to its place, and of several steps in one go the rest is dropped when one fails.
import { Problem } from "./address.ts";
import { DEAF, type Tab } from "./chrome.ts";
import { acts, judged, neverPressed, neverTyped, type Control, type Field, type Seen } from "./never.ts";

export const DOES = ["press", "type", "choose", "key", "scroll", "wait", "open", "back", "read", "find", "rows"] as const;
/** `on`: a control's number; for "read" and "rows" the line to go on from. */
export type Step = { do: (typeof DOES)[number]; on?: number; text?: string; enter?: boolean };
type Place = Pick<Control, "kind" | "name" | "path">;
/** A step as a finished task remembers it: the control by its place and its name, not by a number of that day. */
export type Learned = { do: Step["do"]; at?: Place; text?: string; enter?: boolean };
/** `names`: what each number was shown as. */
export type View = { doc: number; url: string; title: string; lines: string[]; names: Record<number, string> };

/**
 * Runs in the page, but in a world of its own beside the page's: the elements are the same, the objects are not, so nothing that a page lays down or changes answers in place
 * of this. `view` tells what stands there from top to bottom: words, a table's cells side by side, each control as `[12 button "Yearly" chosen]`, what lies over the page
 * first, menus and the foot one line each. A number stays with its control as long as the document lives; the others take a control by its number.
 */
function eyes() {
  const MOST = 300_000,
    LINE = 1_000;
  const numbers = new WeakMap<Element, number>(),
    by = new Map<number, WeakRef<Element>>(),
    wrote = new WeakSet<Element>();
  let next = 1;
  const short = (s: string | null | undefined, n = 80) => {
    const t = (s ?? "").slice(0, 5_000).replace(/\s+/g, " ").replaceAll('"', "'").trim();
    return t.length > n ? `${t.slice(0, n - 1)}…` : t;
  };
  /** (A form with a field called "id" or "method" says that field when it is asked for form.id.) */
  const attr = (e: Element, a: string) => Element.prototype.getAttribute.call(e, a) ?? "";
  const code = (e: Element, from: string[]) => short(from.map((a) => attr(e, a)).join(" "), 300);
  const fieldsOf = Object.getOwnPropertyDescriptor(HTMLFormElement.prototype, "elements")!.get!;
  const control = (e: Element) => (e.tagName === "LABEL" ? ((e as HTMLLabelElement).control ?? e) : e) as HTMLInputElement;
  const words = (e: Element | null | undefined) => (e as HTMLElement | null | undefined)?.innerText ?? e?.textContent ?? "";
  const up = (e: Element): Element | null => e.assignedSlot ?? e.parentElement ?? (e.getRootNode() as ShadowRoot).host ?? null;
  const get = (n: number) => {
    const e = by.get(n)?.deref();
    return e?.isConnected ? (e as HTMLElement) : undefined;
  };
  const number = (e: Element): number => {
    let n = numbers.get(e);
    if (!n) (numbers.set(e, (n = next++)), by.set(n, new WeakRef(e)));
    return n;
  };
  const nameOf = (e: Element): string => {
    const c = control(e),
      field = /^(?:INPUT|SELECT|TEXTAREA)$/.test(c.tagName) && !/^(?:submit|button|reset|image)$/.test(c.type);
    const other = attr(e, "aria-labelledby")
      .split(/\s+/)
      .map((id) => words(id ? document.getElementById(id) : undefined))
      .join(" ");
    const labels = field ? [...(c.labels ?? [])].map((l) => words(l)).join(" ") : "";
    const picture = e.querySelector("img[alt],svg[aria-label],svg title,[aria-label]");
    return short(
      [
        attr(e, "aria-label"),
        other,
        labels,
        field ? "" : words(e),
        c.placeholder,
        field ? "" : c.value,
        attr(e, "alt"),
        attr(e, "title"),
        picture?.getAttribute("alt") ?? picture?.getAttribute("aria-label") ?? picture?.textContent,
        attr(c, "name"),
        attr(e, "id"),
      ].find((s) => typeof s === "string" && s.trim()),
    );
  };
  const kindOf = (e: HTMLElement, style = getComputedStyle(e)): string | undefined => {
    const role =
        attr(e, "role")
          .split(/\s+/)
          .find((r) =>
            /^(?:button|link|tab|option|checkbox|radio|switch|combobox|slider|treeitem|textbox|searchbox|menuitem\w*)$/.test(r),
          ) ?? "",
      type = (e as HTMLInputElement).type;
    if (e.tagName === "INPUT")
      return type === "hidden"
        ? undefined
        : /^(?:checkbox|radio)$/.test(type)
          ? type
          : /^(?:submit|button|image|reset)$/.test(type)
            ? "button"
            : type === "range"
              ? "slider"
              : "field";
    if (e.tagName === "SELECT") return "list";
    if (e.tagName === "TEXTAREA" || /^(?:textbox|searchbox)$/.test(role) || (e.isContentEditable && !e.parentElement?.isContentEditable))
      return "field";
    if (role) return role.startsWith("menuitem") ? "menu item" : role;
    if (e.tagName === "BUTTON" || e.tagName === "SUMMARY") return "button";
    if (e.tagName === "A" && e.hasAttribute("href")) return "link";
    // the square of many a checkbox is painted: the real one is there and cannot be seen, its words are what is pressed
    if (e.tagName === "LABEL" && /^(?:checkbox|radio)$/.test(control(e).type)) {
      const r = control(e).getBoundingClientRect();
      if (r.width < 3 || getComputedStyle(control(e)).opacity === "0") return control(e).type;
    }
    // no word of its being a button, but the pointer turns into a hand over it, and not already over what holds it
    if (
      e.hasAttribute("onclick") ||
      (style.cursor === "pointer" && e.tagName !== "LABEL" && e.parentElement && getComputedStyle(e.parentElement).cursor !== "pointer")
    )
      return (e.textContent ?? "").trim() || attr(e, "aria-label") || attr(e, "alt") || attr(e, "title") ? "button" : undefined;
  };
  /** The part of it that stands in the window. */
  const onScreen = (e: Element) => {
    const r = e.getBoundingClientRect();
    return {
      left: Math.max(0, r.left),
      right: Math.min(innerWidth, r.right),
      top: Math.max(0, r.top),
      bottom: Math.min(innerHeight, r.bottom),
    };
  };
  let stood: { list: Element; top: number; rows: [Element, string][]; swaps: boolean } | undefined;
  /** What moves when one scrolls: the page, or where that stands still (as in most apps) the largest box in it that does. */
  const scroller = (): Element | undefined => {
    const page = document.scrollingElement,
      flow = (e: Element) => getComputedStyle(e).overflowY,
      long = page && page.scrollHeight > innerHeight + 1 ? page : undefined,
      of = flow(document.documentElement);
    if (long && !/hidden|clip/.test(of === "visible" && document.body ? flow(document.body) : of)) return long;
    let best: Element | undefined,
      most = 0;
    const search = (from: ParentNode) => {
      for (const e of from.querySelectorAll("*")) {
        if (e.shadowRoot) search(e.shadowRoot);
        if (e.scrollHeight <= e.clientHeight + 1 || e === document.body || e.tagName === "TEXTAREA" || !/auto|scroll/.test(flow(e)))
          continue;
        const r = onScreen(e),
          size = Math.max(0, r.right - r.left) * Math.max(0, r.bottom - r.top);
        if (size > most && e.checkVisibility({ visibilityProperty: true })) [best, most] = [e, size];
      }
    };
    search(document);
    return best ?? long;
  };
  /** Other things stand in it, as in a card that can be pressed. */
  const holds = (e: Element, kind: string) =>
    !/^(?:field|list|slider|checkbox|radio)$/.test(kind) &&
    (!!e.querySelector("h1,h2,h3,h4,h5,h6,p,table,ul,ol,input,select,textarea,button,a[href]") ||
      (e.textContent ?? "").trim().length > 160);
  const stateOf = (e: Element, kind: string) => {
    const c = control(e),
      is = (a: string, v = "true") => attr(e, a) === v,
      current = attr(e, "aria-current");
    const list = c.tagName === "SELECT" ? (c as unknown as HTMLSelectElement) : undefined,
      options = list ? [...list.options].slice(0, 15).map((o) => short(o.label, 40)) : [];
    return [
      list
        ? ` = "${short(list.selectedOptions[0]?.label, 40)}" of ${options.map((o) => `"${o}"`).join(", ")}${list.length > 15 ? ` and ${list.length - 15} more` : ""}`
        : kind === "field" && c.type !== "password" && (c.value || (words(e).trim() && e.tagName !== "INPUT"))
          ? ` = "${short(c.value || words(e), 60)}"`
          : "",
      c.disabled || is("aria-disabled") ? " off" : "",
      c.checked || is("aria-checked") ? " checked" : "",
      is("aria-selected") || is("aria-pressed") || (current && current !== "false") ? " chosen" : "",
      is("aria-expanded") ? " open" : is("aria-expanded", "false") ? " closed" : "",
    ].join("");
  };
  const field = (c: HTMLInputElement): Field => {
    const role = attr(c, "role"),
      name = attr(c, "name"),
      lines = c.tagName === "TEXTAREA" || c.isContentEditable;
    return {
      type: c.type || "text",
      auto: attr(c, "autocomplete"),
      lines,
      says: short([name, attr(c, "id"), c.placeholder, attr(c, "title"), nameOf(c)].filter(Boolean).join(" "), 300),
      search:
        c.type === "search" ||
        role === "searchbox" ||
        (lines && role === "combobox") ||
        !!c.closest('[role="search"],search') ||
        /^(?:q|s|k|kw|query|term|keywords?)$/i.test(name),
    };
  };
  /** The part of the page a field without a form belongs to: the nearest that has a button with a word on it. */
  const part = (e: Element): Element => {
    for (let x = up(e); x; x = up(x))
      if (
        [...x.querySelectorAll('button,[role="button"],input[type="submit"],input[type="button"]')].some(
          (b) => (words(b) || (b as HTMLInputElement).value || "").trim().length > 2,
        )
      )
        return x;
    return document.body;
  };
  const tell = (e: HTMLElement): Seen => {
    const c = control(e),
      form = c.form,
      link = e.closest("a[href]") as HTMLAnchorElement | null,
      kind = kindOf(e) ?? "button";
    // the shortest place that only this one has: by what somebody named, else by counting
    const only = (q: string) => {
      try {
        const all = document.querySelectorAll(q);
        return all.length === 1 && all[0] === e;
      } catch {
        return false;
      }
    };
    let path = "",
      typed = false;
    for (const a of ["id", "data-testid", "data-test", "name", "aria-label", "href"]) {
      const v = attr(e, a),
        q = `${e.tagName.toLowerCase()}[${a}="${CSS.escape(v)}"]`;
      if (v && v.length < 120 && !/\d{4,}|:r[0-9a-z]+:/.test(v) && only(q)) {
        path = q;
        break;
      }
    }
    for (let n: Element | null = path ? null : e, i = 0; n && n !== document.documentElement && i < 12; n = n.parentElement, i++) {
      const tag = n.tagName.toLowerCase(),
        like = [...(n.parentElement?.children ?? [])].filter((x) => x.tagName === n!.tagName);
      path = `${tag}${like.length > 1 ? `:nth-of-type(${like.indexOf(n) + 1})` : ""}${path ? ` > ${path}` : ""}`;
      if (only(path)) break;
    }
    const submits = !!form && (c.type === "submit" || c.type === "image"),
      all = form ? ([...(fieldsOf.call(form) as HTMLCollection)] as HTMLInputElement[]).slice(0, 300) : [];
    if (form ? submits : /^(?:BUTTON|INPUT)$/.test(c.tagName) || attr(e, "role") === "button")
      for (let x: Element | null = form && wrote.has(form) ? form : e; x && !typed; x = up(x)) typed = wrote.has(x);
    const inputs = all.filter(
        (x) =>
          x.tagName === "TEXTAREA" ||
          (x.tagName === "INPUT" && !/^(?:hidden|submit|button|reset|image|checkbox|radio|range|color)$/.test(x.type)),
      ),
      send = all.find((x) => /^(?:submit|image)$/.test(x.type));
    const to = typeof link?.href === "string" && /^https?:/i.test(link.href) && link.href.length < 4_000 ? link.href : undefined;
    return {
      kind,
      name: nameOf(e),
      path,
      tag: c.tagName.toLowerCase(),
      off: !!c.disabled || attr(e, "aria-disabled") === "true",
      holds: holds(e, kind),
      submits,
      typed,
      code: code(e, ["id", "name", "data-testid", "data-test", "data-action", "class"]),
      ...(/^(?:field|combobox|slider)$/.test(kind) && { field: field(c) }),
      ...(to && { href: to, here: to.split("#")[0] === location.href.split("#")[0] }),
      ...(form && {
        form: {
          code: code(form, ["id", "name", "action", "class"]),
          post: (attr(c, "formmethod") || attr(form, "method")).toLowerCase() === "post",
          address: form.hasAttribute("action") || c.hasAttribute("formaction") || attr(form, "method").toLowerCase() === "get",
          search: /search/i.test(code(form, ["id", "class", "action"])),
          picks: !inputs.length && all.some((x) => x.tagName === "SELECT"),
          button: send ? nameOf(send) : "",
          fields: inputs.slice(0, 40).map(field),
        },
      }),
    };
  };
  /** Whether a press at this point meets it, and no other control that stands in it or lies over it. */
  const free = (e: Element, x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return false;
    let hit = document.elementFromPoint(x, y);
    for (let d: Element | null | undefined; hit?.shadowRoot && (d = hit.shadowRoot.elementFromPoint(x, y)) && d !== hit; ) hit = d;
    for (let at = hit; at; at = up(at)) {
      if (at === e || (at.tagName === "LABEL" && (at as HTMLLabelElement).control === control(e))) return true;
      if (kindOf(at as HTMLElement)) return false;
    }
    return false;
  };
  const focused = () => {
    let e = document.activeElement;
    while (e?.shadowRoot?.activeElement) e = e.shadowRoot.activeElement;
    return e;
  };
  const changed = (e: Element) => {
    for (const what of ["input", "change"]) e.dispatchEvent(new Event(what, { bubbles: true, composed: true }));
  };

  /** When the page has been drawn twice more: what it does as something moves is done by then. (One that is not drawn at all is not waited for.) */
  const drawn = () =>
    new Promise<void>((go) => {
      const late = setTimeout(go, 250);
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          clearTimeout(late);
          go();
        }),
      );
    });

  const view = (): View => {
    const page: string[] = [],
      over: string[] = [],
      names: Record<number, string> = {};
    let out = page,
      line = "",
      letters = 0,
      unseen = 0,
      cell = 0,
      menu = false,
      scrolled = false;
    const say = (t: string) => {
      out.push(t);
      letters += t.length;
    };
    const flush = () => {
      if (cell) return void (line += " ");
      let t = line
        .replace(/\s+/g, " ")
        .trim()
        .replace(/^(?:\| ?)+|(?: ?\|)+$/g, "")
        .trim();
      line = "";
      // controls side by side are one line
      const row = /^(?:\[\d+ [^\]]*\]\s*)+$/;
      if (t.length < 240 && row.test(t) && row.test(out.at(-1) ?? "") && out.at(-1)!.length + t.length < 240)
        return void ((out[out.length - 1] += ` ${t}`), (letters += t.length));
      if (t === "-" || /^#+$/.test(t)) return;
      // a long one goes on in the next line, and no control is cut in two
      while (t.length > LINE && letters <= MOST) {
        let end = t.lastIndexOf(" ", LINE);
        const open = t.lastIndexOf(" [", end);
        if (open > 0 && /^ \[\d+ [^\]]*$/.test(t.slice(open, end))) end = open;
        if (end < 1) end = LINE;
        say(t.slice(0, end));
        t = t.slice(end).trimStart();
      }
      if (t) say(t.slice(0, LINE));
    };
    const inside = (e: HTMLElement, shown: boolean, pre: boolean) => {
      const was = scrolled;
      scrolled ||= e.scrollTop > 0 || e.scrollLeft > 0;
      for (const n of e.shadowRoot
        ? [e.shadowRoot]
        : e.tagName === "SLOT"
          ? (e as HTMLSlotElement).assignedNodes({ flatten: true })
          : e.tagName === "DETAILS" && !(e as HTMLDetailsElement).open
            ? [...e.children].filter((c) => c.tagName === "SUMMARY")
            : [...e.childNodes])
        walk(n, shown, pre);
      scrolled = was;
    };
    function walk(node: Node, shown: boolean, pre: boolean): void {
      if (letters + line.length > MOST) return;
      if (node.nodeType === Node.TEXT_NODE) {
        if (!shown) return;
        const t = (node.nodeValue ?? "").slice(0, MOST).replace(/\[(?=\d+ )/g, "("); // only a control of ours has a number in brackets
        if (pre)
          t.split("\n").forEach((row, i) => {
            if (i) flush();
            line += row;
          });
        else line += t;
        return;
      }
      if (node.nodeType === Node.DOCUMENT_FRAGMENT_NODE) return void node.childNodes.forEach((n) => walk(n, shown, pre));
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      const e = node as HTMLElement,
        tag = e.tagName.toUpperCase();
      if (/^(?:SCRIPT|STYLE|NOSCRIPT|TEMPLATE|HEAD|CANVAS|VIDEO|AUDIO|OBJECT|EMBED|DATALIST)$/.test(tag)) return;
      if (tag === "BR") return flush();
      const style = getComputedStyle(e),
        box = e.getBoundingClientRect(),
        share = (box.width * box.height) / (innerWidth * innerHeight),
        boxed = style.display !== "contents";
      // (what only fades in when one scrolls to it stands in its place below, and is told)
      if (
        boxed &&
        (!e.checkVisibility() || (Number(style.opacity) < 0.05 && !(box.top > innerHeight && /^(?:static|relative)$/.test(style.position))))
      )
        return;
      if (tag === "IFRAME")
        return void (share > 0.05 && (line += ` [a page in the page: "${short(e.title || (e as HTMLIFrameElement).src, 60)}"] `));
      shown = style.visibility === "visible" && parseFloat(style.fontSize) >= 1;
      pre = /pre|break-spaces/.test(style.whiteSpace);
      const kind = shown ? kindOf(e, style) : undefined;
      if (!kind && (tag === "IMG" || tag === "SVG" || attr(e, "role") === "img")) {
        const t = short(attr(e, "aria-label") || attr(e, "alt") || e.querySelector("title")?.textContent, 100),
          drawn =
            tag === "SVG"
              ? short(
                  [...e.querySelectorAll("text")]
                    .slice(0, 300)
                    .map((x) => x.textContent)
                    .join(" "),
                  600,
                )
              : "";
        if (shown && !menu) line += `${t && ` (picture: ${t}) `}${drawn && ` (written in a picture: ${drawn}) `}`;
        return;
      }
      // there, and nobody sees it: a box of no size, a place beside or above the page. A few words of it are told as such, for "4.5 out of 5 stars" stands like that.
      if (
        boxed &&
        tag !== "BODY" &&
        (((box.width < 2 || box.height < 2) &&
          (style.overflow !== "visible" || (style.transform !== "none" && box.width + box.height < 2))) ||
          (!scrolled && box.width > 0 && box.height > 0 && (box.right + scrollX < 1 || box.bottom + scrollY < 1)) ||
          /^inset\((?:50|100)%/.test(style.clipPath) ||
          parseFloat(style.textIndent) < -500)
      ) {
        const t =
          shown && !kind && !e.closest('[aria-hidden="true"]') && !e.querySelector("a,button,input,select,textarea")
            ? short(e.textContent, 120)
            : "";
        if (t && unseen < 3_000) ((line += ` (unseen: ${t}) `), (unseen += t.length));
        return;
      }
      // (a menu that stays at the side while one scrolls, or a bar at the top, lies over nothing)
      const middle = box.left < innerWidth / 2 && box.right > innerWidth / 2 && !(box.top < 1 && box.height < innerHeight / 4);
      if (
        out === page &&
        (e.matches('dialog[open],[role="dialog"],[role="alertdialog"],[aria-modal="true"]') ||
          (style.position === "fixed" && share > 0.12 && middle && !e.contains(document.querySelector("h1"))))
      ) {
        flush();
        out = over;
        inside(e, shown, pre);
        flush();
        out = page;
        return;
      }
      if (!menu && out === page && e.matches('nav,footer,[role="navigation"],[role="contentinfo"]')) {
        flush();
        const from = page.length;
        menu = true;
        inside(e, shown, pre);
        flush();
        menu = false;
        const all = page.splice(from).join(" ");
        if (all)
          page.push(
            `${tag === "FOOTER" ? "foot" : "menu"}: ${all.length > 700 ? `${all.slice(0, Math.max(200, all.lastIndexOf("[", 700)))}… (more here: find)` : all}`,
          );
        return;
      }
      // a cell is a part of its row, but whole pages stand in a table's cell too (Hacker News)
      const cellOf = style.display === "table-cell",
        td = cellOf && !e.querySelector("table") && (e.textContent ?? "").length < 600,
        block = cellOf ? !td : !/^(?:inline|contents|ruby)/.test(style.display);
      if (block) flush();
      if (/^H[1-6]$/.test(tag)) line += `${"#".repeat(Number(tag[1]))} `;
      if (tag === "LI") line += "- ";
      if (td) cell++;
      const more = !!kind && holds(e, kind);
      if (kind) {
        const n = number(e);
        names[n] = more ? kind : `${kind} "${nameOf(e)}"`;
        line += ` [${n} ${names[n]}${stateOf(e, kind)}] `;
      }
      if (!kind || more) inside(e, shown, pre);
      if (td) (cell--, (line += " | "));
      if (block) flush();
    }
    walk(document.body ?? document.documentElement, true, false);
    flush();
    if (letters > MOST)
      page.push("(the page is longer than can be told here: go on with its own search, its filters or a link to one of its parts)");
    return {
      doc: performance.timeOrigin,
      url: location.href.slice(0, 2_000),
      title: short(document.title, 200),
      lines: [...over.map((l) => `over the page: ${l}`), ...page],
      names,
    };
  };

  return {
    view,
    tell: (n: number) => {
      const e = get(n);
      return e && tell(e);
    },
    /** The number a remembered control has today. */
    again(k: Pick<Control, "kind" | "name" | "path">): number | undefined {
      // (in its old place a number in its name may be another one: "Show all 23")
      const bare = (s: string) => s.replace(/\d+/g, "0"),
        same = (e: Element | null | undefined, there = false) =>
          !!e && (kindOf(e as HTMLElement) ?? "button") === k.kind && (there ? bare(nameOf(e)) === bare(k.name) : nameOf(e) === k.name);
      let e: Element | null | undefined = null;
      try {
        e = document.querySelector(k.path);
      } catch {
        /* it stood in a part of its own */
      }
      if (!same(e, true)) e = [...by.values()].map((r) => r.deref()).find((x) => x?.isConnected && same(x));
      return e ? number(e) : undefined;
    },
    /** What it is this moment, in sight and with all done that its page does when it comes there, and where a finger would press it; no place when something lies over it or it never stands still. */
    async aim(n: number): Promise<{ seen: Seen; at?: [number, number] } | undefined> {
      const e = get(n);
      if (!e) return undefined;
      e.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
      for (const x of [e.closest("a[href]"), control(e).form]) x?.setAttribute("target", "_self"); // one page is looked at, not two
      let at: [number, number] | undefined;
      for (let i = 0, was = ""; i < 12 && !at && e.isConnected; i++) {
        await drawn();
        const box = [...e.getClientRects()].find((r) => r.width > 1 && r.height > 1),
          now = box ? [box.left, box.top, box.width].map(Math.round).join() : "";
        if (box && now === was) {
          at = [
            [0.5, 0.5],
            [0.2, 0.5],
            [0.8, 0.5],
            [0.5, 0.2],
            [0.5, 0.8],
            [0.05, 0.1],
            [0.95, 0.9],
          ]
            .map(([x, y]): [number, number] => [box.left + box.width * x, box.top + box.height * y])
            .find(([x, y]) => free(e, x, y));
          break;
        }
        was = now;
      }
      return e.isConnected ? { seen: tell(e), at } : undefined;
    },
    click: (n: number) => void get(n)?.click(),
    /** A field made ready for the keys, its old words taken up so that the new ones replace them. A day or a slider is set at once. `mark`: from now on its form's buttons may send something. */
    write(n: number, mark: boolean, text: string): "set" | "ready" | undefined {
      const e = get(n);
      if (!e) return undefined;
      const c = control(e);
      if (mark) wrote.add(c.form ?? part(e));
      c.scrollIntoView({ block: "center", behavior: "instant" });
      if (/^(?:date|time|month|week|datetime-local|color|range)$/.test(c.type)) return ((c.value = text), changed(c), "set");
      c.focus();
      if (typeof c.select === "function") c.select();
      else getSelection()?.selectAllChildren(c);
      const on = focused();
      return on && c.contains(on) ? "ready" : undefined;
    },
    value: (n: number) => {
      const e = get(n);
      return e && short(control(e).value ?? words(e), 200);
    },
    choose(n: number, text: string): { names: string[]; chosen?: string } {
      const list = get(n) as HTMLSelectElement | undefined,
        names = [...(list?.options ?? [])].map((o) => short(o.label, 200)),
        want = text.toLowerCase().trim(),
        like = (f: (n: string) => boolean) => names.findIndex((x) => f(x.toLowerCase()));
      const i = [like((x) => x === want), like((x) => x.startsWith(want)), like((x) => x.includes(want))].find((x) => x >= 0);
      if (!list || !want || i === undefined) return { names: names.slice(0, 40) };
      list.selectedIndex = i;
      changed(list);
      return { names: [], chosen: names[i] };
    },
    /** What the keys go to; "closed" when that cannot be seen from here. */
    active(): Seen | "closed" | undefined {
      const e = focused();
      return !e || e === document.body
        ? undefined
        : /^I?FRAME$/.test(e.tagName) || (e.tagName.includes("-") && !e.shadowRoot)
          ? "closed"
          : tell(e as HTMLElement);
    },
    /** How many screens lie below this one; undefined where nothing scrolls. `go`: first down to its end. */
    below(go: boolean): number | undefined {
      const e = scroller(),
        high = e === document.scrollingElement ? innerHeight : (e?.clientHeight ?? 0);
      if (!e) return undefined;
      if (go) e.scrollTo({ top: e.scrollHeight, behavior: "instant" });
      const left = e.scrollHeight - high - e.scrollTop;
      return left < 2 ? 0 : left / high;
    },
    /** Notes what stands in the window of the list and where it is; true where it is known already that the list draws only the rows in its window. */
    note(): boolean {
      const e = scroller(),
        r = e && onScreen(e);
      if (!e || !r) return false;
      stood = { list: e, top: e.scrollTop, rows: [], swaps: stood?.list === e && stood.swaps };
      for (const x of (e === document.scrollingElement ? document.body : e).querySelectorAll("*")) {
        if (stood.rows.length >= 60) break;
        const at = x.childElementCount || (x.textContent ?? "").trim().length < 2 ? undefined : x.getBoundingClientRect();
        if (at?.height && at.top >= r.top - 1 && at.bottom <= r.bottom + 1) stood.rows.push([x, x.textContent!]);
      }
      return stood.swaps;
    },
    /** Whether most of what was noted is gone or says something else: then the list exchanges its rows as one scrolls. */
    swapped(): boolean {
      if (!stood || stood.swaps) return !!stood;
      const gone = stood.rows.filter(([x, was]) => !x.isConnected || x.textContent !== was).length;
      return (stood.swaps = stood.rows.length > 2 && gone * 2 > stood.rows.length);
    },
    /** From where the list was noted one window on, a little less, so that no row is passed over. */
    onward: (by: number) =>
      stood?.list.scrollTo({
        top: stood.top + by * 0.85 * (stood.list === document.scrollingElement ? innerHeight : stood.list.clientHeight),
        behavior: "instant",
      }),
    /** Where the wheel is turned: over the box that scrolls, else over the middle of the page. */
    wheel(): [number, number] {
      const e = scroller(),
        r = e && e !== document.scrollingElement ? onScreen(e) : undefined;
      return r ? [(r.left + r.right) / 2, (r.top + r.bottom) / 2] : [600, 450];
    },
    /** An emptied field tells its page so, as with a finger on the key. */
    empty: () => void document.execCommand("delete"),
    /** Comes back when nothing has changed for half a second, or after so many milliseconds. */
    quiet: (most: number) =>
      new Promise<void>((done) => {
        const end = () => {
            seen.disconnect();
            clearTimeout(still);
            clearTimeout(late);
            done();
          },
          late = setTimeout(end, most),
          seen = new MutationObserver(() => {
            clearTimeout(still);
            still = setTimeout(end, 500);
          });
        let still = setTimeout(end, 500);
        seen.observe(document, { subtree: true, childList: true, characterData: true });
      }),
    async wait(text: string, ms: number): Promise<boolean> {
      for (const end = performance.now() + ms; ; await new Promise((go) => setTimeout(go, 200))) {
        if (words(document.body).toLowerCase().includes(text)) return true;
        if (performance.now() > end) return false;
      }
    },
  };
}

type Eyes = ReturnType<typeof eyes>;
const CALL = `function (what, ...given) { return (globalThis.eyes ??= (${eyes})())[what](...given); }`;

/** As much of a view as goes into one answer, from a line on, and the numbers of the lines at both ends. */
export function part(v: View, from = 1, most = 9_000): { text: string; first: number; last: number } {
  const first = Math.max(1, Math.min(from || 1, v.lines.length)),
    said: string[] = [];
  for (let i = first - 1, n = 0; i < v.lines.length && (n += v.lines[i].length + 1) <= most; i++) said.push(v.lines[i]);
  if (!said.length && v.lines.length) said.push(v.lines[first - 1].slice(0, most));
  return { text: said.join("\n"), first, last: first + said.length - 1 };
}

/** Under these everybody has a website of their own: a.github.io and b.github.io are two. */
const SHARED =
  /\.(?:myshopify\.com|git(?:hub|lab)\.io|vercel\.app|netlify\.app|pages\.dev|workers\.dev|web\.app|firebaseapp\.com|herokuapp\.com|onrender\.com|fly\.dev|replit\.app|streamlit\.app|hf\.space|surge\.sh|azurewebsites\.net|amazonaws\.com|cloudfront\.net|blogspot\.com|wordpress\.com|substack\.com|tumblr\.com|neocities\.org|notion\.site|gitbook\.io|readthedocs\.io|webflow\.io|framer\.(?:app|website)|wixsite\.com|weebly\.com|squarespace\.com|godaddysites\.com|jimdofree\.com|carrd\.co|itch\.io)$/;
/** The name somebody registered: shop.example.co.uk is example.co.uk. An address in numbers is itself. */
export const nameOf = (host: string): string =>
  /^[\d.]+$|:/.test(host)
    ? host
    : host
        .replace(/^www\./, "")
        .split(".")
        .slice(SHARED.test(host) || /\.(?:co|com|net|org|gov|ac|edu)\.[a-z]{2}$/.test(host) ? -3 : -2)
        .join(".");
/** Whether an address is on one of these websites. */
export const onSites = (sites: Iterable<string>): ((url: string) => boolean) => {
  const names = new Set([...sites].map(nameOf));
  return (url) => {
    const u = URL.parse(url);
    return !!u && /^https?:$/.test(u.protocol) && names.has(nameOf(u.hostname));
  };
};

/** Keys by their names, with the numbers that Windows gave them. */
const KEYS: Record<string, number> = {
  Enter: 13,
  Escape: 27,
  Tab: 9,
  ArrowDown: 40,
  ArrowUp: 38,
  ArrowLeft: 37,
  ArrowRight: 39,
  PageDown: 34,
  PageUp: 33,
  Home: 36,
  End: 35,
};
export type Told = { ok: boolean; said: string; /** What a later run can do again. */ learned?: Learned };
export type Hands = {
  /** Where the page is now. */ url(): string;
  view(): Promise<View>;
  /** One step. What it did, or why it was not done. `shown`: the view in which whoever gives the steps has seen the numbers. */
  step(s: Step, shown: View): Promise<Told>;
  /** The number a remembered control has today; the page has to be looked at first. */ again(at: Place): Promise<number | undefined>;
  /** The address behind a control's number. */ addressOf(n: number): Promise<string | undefined>;
};
/** Why a step is not done, in words for whoever gives the steps. */
class No extends Error {}
const refuse = (why: string | undefined | false): void => {
  if (why) throw new No(why);
};
const rest = (ms: number) => new Promise<void>((done) => setTimeout(done, ms)),
  hostOf = (u: string) => URL.parse(u)?.hostname ?? "?",
  /** (in its old place a number in a name may be another one: "Load more (118)") */ bare = (s: string) => s.replace(/\d+/g, "0");

/** Takes an open page in hand. It stays on its own website and on `sites` (names of hosts); another one is not even asked. `left`: milliseconds that whoever wants something still waits. */
export async function hands(tab: Tab, o: { sites: string[]; left(): number }): Promise<Hands> {
  const { frame } = tab,
    now = () => performance.now(),
    /** What the page itself can hold up is waited for so long and no longer. */
    ask = <T = any>(method: string, params: object = {}, most = 30_000): Promise<T> => {
      let late: NodeJS.Timeout;
      return Promise.race([
        tab.ask(method, params, 0) as Promise<T>,
        new Promise<never>((_, no) => {
          late = setTimeout(() => no(new Problem("time", "the page does not answer")), Math.max(1, Math.min(most, o.left())));
        }),
      ]).finally(() => clearTimeout(late));
    },
    look = async <K extends keyof Eyes>(what: K, ...given: Parameters<Eyes[K]>): Promise<Awaited<ReturnType<Eyes[K]>>> => {
      // (the same world again as long as the document lives)
      const { executionContextId } = await ask("Page.createIsolatedWorld", { frameId: frame, worldName: "coldblood" });
      const { result, exceptionDetails: broke } = await ask("Runtime.callFunctionOn", {
        functionDeclaration: CALL,
        arguments: [what, ...given].map((value) => ({ value })),
        executionContextId,
        returnByValue: true,
        awaitPromise: true,
      });
      if (broke) throw new Problem("unreadable", String(broke.exception?.description ?? broke.text).slice(0, 500));
      return result.value;
    };

  // ---------- what the page does by itself ----------
  const start = (await ask("Page.getFrameTree")).frameTree.frame as { url: string; urlFragment?: string },
    mayOpen = onSites([...o.sites, hostOf(start.url)]); // (the address it was given may lead to another one)
  let url = start.url + (start.urlFragment ?? ""),
    ready = true,
    heard = -Infinity;
  /** What it still waits for: data or a program (false), or the next page (true). */
  const open = new Map<string, boolean>(),
    cut: string[] = [];
  tab.hear = (method, p) => {
    if (method === "Network.requestWillBeSent") {
      const page = p.type === "Document";
      if (
        p.frameId === frame &&
        (page || /^(?:XHR|Fetch|Script)$/.test(p.type)) &&
        (page || !DEAF.test(hostOf(p.request.url)) || DEAF.test(hostOf(url)))
      )
        open.set(p.requestId, page);
    } else if (method === "Network.loadingFinished" || method === "Network.loadingFailed") {
      if (open.delete(p.requestId)) heard = now();
    } else if (method === "Page.frameNavigated" && p.frame.id === frame) {
      url = p.frame.url + (p.frame.urlFragment ?? "");
      ready = p.type === "BackForwardCacheRestore";
      for (const id of open.keys()) if (id !== p.frame.loaderId) open.delete(id); // (the page before it waits for nothing any more)
    } else if (method === "Page.navigatedWithinDocument" && p.frameId === frame) {
      url = p.url;
      ready = true;
    } else if (method === "Page.domContentEventFired") ready = true;
    else if (method === "Fetch.requestPaused") {
      // each page it is about to open is held, and one that may not be seen here ends before anything is sent; this page stays as it is
      const away = p.frameId === frame && !mayOpen(p.request.url);
      if (away && cut.length < 9) cut.push(p.request.url.slice(0, 2_000));
      void (
        away
          ? tab.ask("Fetch.failRequest", { requestId: p.requestId, errorReason: "Aborted" }, 0)
          : tab.ask("Fetch.continueRequest", { requestId: p.requestId }, 0)
      ).catch(() => {});
    }
  };
  for (const p of tab.flying.values()) tab.hear("Network.requestWillBeSent", p); // (it had begun before we came)
  await Promise.all([
    ask("Fetch.enable", { patterns: [{ resourceType: "Document" }] }),
    ask("Emulation.setFocusEmulationEnabled", { enabled: true }), // several pages may be open, and each believes it is the one in front
    ask("Emulation.setDeviceMetricsOverride", { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false }), // what lies over a page is told by the share of a window of this size
  ]);

  const until = async (is: () => boolean, most: number) => {
    for (const end = now() + Math.min(most, o.left()); !is() && now() < end; ) await rest(25);
  };
  /** Waits until the page has stood still for half a second, eight at the most; while it still asks for data three, while the next page is on its way ten. */
  const settle = async () => {
    const begun = now();
    for (let moves = 0; ; ) {
      const still = await look("quiet", Math.max(0, Math.min(8_000, o.left() - 1_000))).then(
        () => true,
        () => false, // it went on to another page, or is gone
      );
      const waited = now() - begun;
      if (o.left() < 1_500) return;
      if (!still) {
        if (++moves > 3) return;
        await until(() => ready, 8_000);
      } else if (!(open.size || now() - heard < 500) || waited >= ([...open.values()].includes(true) ? 10_000 : 3_000)) return;
    }
  };

  // ---------- fingers ----------
  const mouse = (type: string, [x, y]: [number, number], more = {}) => ask("Input.dispatchMouseEvent", { type, x, y, ...more });
  /** A press; where a finger finds no place, by the program. `may` sees the control twice: in sight, and once more with the finger over it, for some turn into another one then. */
  const finger = async (n: number, may: (seen?: Seen) => Control): Promise<Control> => {
    let spot = await look("aim", n),
      c = may(spot?.seen);
    if (spot?.at) {
      await mouse("mouseMoved", spot.at);
      spot = await look("aim", n);
      c = may(spot?.seen);
    }
    if (spot?.at) {
      const left = { button: "left", clickCount: 1 };
      await mouse("mousePressed", spot.at, { ...left, buttons: 1 });
      await mouse("mouseReleased", spot.at, left);
    } else await look("click", n);
    return c;
  };
  const press = async (key: string, code: string, number: number, text?: string) => {
    const it = { key, code, windowsVirtualKeyCode: number };
    await ask("Input.dispatchKeyEvent", { type: text ? "keyDown" : "rawKeyDown", ...it, ...(text && { text, unmodifiedText: text }) });
    await ask("Input.dispatchKeyEvent", { type: "keyUp", ...it });
  };
  /** Letter by letter: lists that offer words listen to the keys. */
  const write = async (text: string) => {
    for (const c of text) {
      const big = c.toUpperCase();
      if (/[a-z]/i.test(c)) await press(c, `Key${big}`, big.charCodeAt(0), c);
      else if (/\d/.test(c)) await press(c, `Digit${c}`, c.charCodeAt(0), c);
      else if (c === " ") await press(c, "Space", 32, c);
      else if (c < "\x7f") await press(c, "", 0, c);
      else await ask("Input.insertText", { text: c });
      if (text.length <= 60) await rest(20);
    }
  };
  const go = async (to: string) => {
    ready = false;
    const went = await ask("Page.navigate", { url: to }, 20_000);
    if (went.errorText) throw new Problem("connection", went.errorText);
    if (went.loaderId) await until(() => ready, 20_000); // (else it is a place on the same page)
  };
  const back = async (): Promise<boolean> => {
    const { currentIndex, entries } = await ask("Page.getNavigationHistory"),
      to = entries[currentIndex - 1];
    if (!to || !mayOpen(to.url)) return false;
    ready = false;
    await ask("Page.navigateToHistoryEntry", { entryId: to.id });
    await until(() => ready, 15_000);
    return true;
  };

  const step: Hands["step"] = async (s, shown) => {
    // (a line break in it would be a press on Enter, and nobody would have asked whether that may be)
    const text = (s.text ?? "").slice(0, 500).replace(/\s+/g, " ").trim(),
      n = s.on ?? 0,
      from = url;
    const no = (said: string): Told => ({ ok: false, said }),
      kept = (c: Control, more = {}): Learned => ({ do: s.do, at: { kind: c.kind, name: c.name, path: c.path }, ...more });
    let did: Told | undefined,
      what: string = s.do,
      broke = "";
    /** The control as it is this moment. It has to be what was shown: between the look and the press a button may have become another one. */
    const same = (seen?: Seen): Control => {
      const c = seen && judged(seen),
        was = shown.names[n];
      if (!c || !was) throw new No(`there is no [${s.on ?? "?"}] on this page now`);
      const is = c.holds ? c.kind : `${c.kind} "${c.name}"`;
      refuse(bare(is) !== bare(was) && `[${n}] is ${is} now and no longer ${was}: look again`);
      what = `${s.do} "${c.name}"`;
      return c;
    };
    const enter = async () => {
      const on = await look("active"),
        c = on === "closed" ? undefined : on && judged(on);
      refuse(on === "closed" && "what Enter would do here cannot be seen: press a control instead");
      refuse(c && (/^(?:field|combobox)$/.test(c.kind) ? neverTyped(c, true) : neverPressed(c)));
      await press("Enter", "Enter", KEYS.Enter, "\r");
    };
    cut.length = 0;
    try {
      switch (s.do) {
        case "press": {
          const may = (seen?: Seen) => {
            const c = same(seen);
            refuse(
              neverPressed(c) ?? (!!c.href && !mayOpen(c.href) && `"${c.name}" leads to another website (${hostOf(c.href)}): not followed`),
            );
            return c;
          };
          may(await look("tell", n));
          // what would open a window of its own opens in this one
          await ask("Runtime.evaluate", { expression: "void (window.open = (u) => { if (u) location.href = String(u); return null; })" });
          const c = await finger(n, may);
          did = { ok: true, said: `pressed "${c.name}"`, learned: kept(c) };
          break;
        }
        case "type": {
          const c = same(await look("tell", n));
          refuse(neverTyped(c, s.enter, text));
          const how = await look("write", n, !c.search, text);
          if (!how) {
            await finger(n, same); // some wake up under a finger only
            const on = await look("active");
            refuse(!on || on === "closed" || neverTyped(judged(on), false, text) ? `"${c.name}" takes no words` : undefined);
          }
          if (how !== "set") await (text ? write(text) : look("empty"));
          const stands = await look("value", n);
          did = {
            ok: true,
            said: `wrote "${text}" into "${c.name}"${stands === undefined || stands === text ? "" : `, where "${stands}" stands now`}`,
            learned: kept(c, { text, ...(s.enter && { enter: true }) }),
          };
          if (s.enter) {
            await enter();
            did.said += " and pressed Enter";
          }
          break;
        }
        case "choose": {
          const c = same(await look("tell", n));
          if (c.kind !== "list") return await step({ do: "press", on: n }, shown);
          refuse(neverPressed(c));
          const { names, chosen } = await look("choose", n, text);
          refuse(chosen === undefined && `"${c.name}" has no "${text}": it has ${names.join(", ")}`);
          did = { ok: true, said: `chose "${chosen}" in "${c.name}"`, learned: kept(c, { text: chosen }) };
          break;
        }
        case "key":
          refuse(!Object.hasOwn(KEYS, text) && `only these keys: ${Object.keys(KEYS).join(", ")}`);
          await (text === "Enter" ? enter() : press(text, text, KEYS[text]));
          did = { ok: true, said: `pressed the key ${text}`, learned: { do: "key", text } };
          break;
        case "scroll": {
          const way = /up/i.test(text) ? "up" : /end|bottom/i.test(text) ? "end" : "down";
          const at = await look("wheel");
          await mouse("mouseMoved", at);
          let grew = 0,
            few = await look("note");
          if (few && way !== "end") await look("onward", way === "up" ? -1 : 1);
          else if (way !== "up" && (await look("below", true)) !== undefined) {
            // The whole page is seen without scrolling, so whoever scrolls wants what only comes then: to the end again and again, until nothing more comes, twelve times at the most
            // unless the end was asked for
            for (const most = way === "end" ? 60 : 12; grew < most && o.left() > 6_000; grew++) {
              await settle();
              if (!(await look("below", false))) break;
              await look("below", true);
            }
            // (but a list that draws only the rows in its window is seen a window at a time: back to where it stood, and one further)
            few = await look("swapped");
            if (few && way === "down") await look("onward", 1);
          } else {
            await mouse("mouseWheel", at, { deltaX: 0, deltaY: way === "up" ? -1_400 : 1_400 });
            await rest(300);
          }
          await settle();
          const more = way === "up" ? undefined : await look("below", false);
          did = {
            ok: true,
            said: `scrolled ${way === "end" ? "to the end" : way}${few ? " in a list that shows only the rows in its window (scroll again for the others)" : grew ? `, where more came ${grew} time${grew === 1 ? "" : "s"}` : ""}${more === undefined ? "" : more ? `: the page goes on for ${Math.max(1, Math.round(more))} more screen${more < 1.5 ? "" : "s"}` : ": this is its end"}`,
            learned: { do: "scroll", text: way },
          };
          break;
        }
        case "wait":
          refuse(!text && "wait for which words?");
          refuse(!(await look("wait", text.toLowerCase(), Math.max(1, Math.min(8_000, o.left() - 1_000)))) && `"${text}" did not come up`);
          did = { ok: true, said: `"${text}" is there`, learned: { do: "wait", text } };
          break;
        case "open": {
          const said = s.on ? same(await look("tell", n)).href : text,
            to = said ? URL.parse(said, from)?.href : undefined;
          if (!to || !/^https?:/.test(to)) throw new No("that is no address");
          refuse(!mayOpen(to) && `${hostOf(to)} is another website: this page stays on its own`);
          refuse(acts(to) && "this address does something in somebody's name (a cart, a vote, the way out): it is not opened");
          did = { ok: true, said: `opened ${to}`, learned: { do: "open", text: to } };
          await go(to);
          break;
        }
        case "back":
          refuse(!(await back()) && "there is no page of this website before this one");
          did = { ok: true, said: "went back", learned: { do: "back" } };
          break;
        default:
          refuse(`"${s.do}" is not a thing to do here`);
      }
    } catch (e) {
      if (e instanceof No) return no(e.message);
      broke = `${what} did not work: ${String((e as Error).message ?? e)
        .split("\n")[0]
        .slice(0, 160)}`;
    }
    if (s.do !== "scroll") await settle(); // (it has waited already)
    const away = (to: string) => no(`${did?.said ?? what}, but it leads to another website (${hostOf(to)}): not followed`);
    if (cut.length) return away(cut[0]);
    if (broke) return no(broke);
    if (url !== from && !mayOpen(url)) {
      // (not by the way that is held: a page made by the page itself)
      const to = url;
      if (!(await back().catch(() => false)) || !mayOpen(url)) await go(from).catch(() => {});
      await settle();
      return away(to);
    }
    return did!;
  };
  await settle();
  return {
    url: () => url,
    view: () => look("view"),
    step,
    again: (k) => look("again", k),
    addressOf: async (n) => (await look("tell", n).catch(() => undefined))?.href,
  };
}
