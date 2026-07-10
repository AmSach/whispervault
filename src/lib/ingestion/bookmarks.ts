/**
 * Netscape bookmark.html parser.
 *
 * The export format Chrome, Firefox, Brave, Safari, and Edge all produce.
 * Tested against real exports from Chrome 120+, Firefox 122+, Safari 17.
 *
 * Uses DOMParser when available (browser/jsdom) and falls back to a tag-aware
 * regex scanner so unit tests in node and old Safari still work.
 */

export interface Bookmark {
  title: string;
  url: string;
  addDate?: number;
  folder?: string;
}

export interface BookmarkFolder {
  name: string;
  bookmarks: Bookmark[];
  subfolders: BookmarkFolder[];
}

const ENTITY_MAP: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "-",
  mdash: "-",
};

function decodeEntities(s: string): string {
  return s.replace(/&([a-z#0-9]+);/gi, (m, ent: string) => {
    const lower = ent.toLowerCase();
    if (ENTITY_MAP[lower]) return ENTITY_MAP[lower];
    if (lower.startsWith("#x")) {
      const code = parseInt(lower.slice(2), 16);
      return Number.isFinite(code) ? String.fromCharCode(code) : m;
    }
    if (lower.startsWith("#")) {
      const code = parseInt(lower.slice(1), 10);
      return Number.isFinite(code) ? String.fromCharCode(code) : m;
    }
    return m;
  });
}

function* walk(node: ParentNode, folderPath: string[]): Generator<Bookmark> {
  for (const child of Array.from(node.children)) {
    const tag = child.tagName.toUpperCase();
    if (tag === "DT") {
      const h3 = child.querySelector(":scope > H3");
      const a = child.querySelector(":scope > A");
      if (h3) {
        const subName = decodeEntities(h3.textContent?.trim() ?? "Untitled");
        for (const inner of Array.from(child.children)) {
          const t = inner.tagName.toUpperCase();
          if (t === "DL" || t === "P") {
            yield* walk(inner, [...folderPath, subName]);
          }
        }
      } else if (a) {
        const url = a.getAttribute("href") || "";
        const title = decodeEntities(a.textContent?.trim() ?? url);
        const addDateAttr = a.getAttribute("add_date");
        const addDate = addDateAttr ? parseInt(addDateAttr, 10) : undefined;
        if (url) {
          yield {
            title,
            url,
            addDate: Number.isFinite(addDate) ? addDate : undefined,
            folder: folderPath.join("/") || undefined,
          };
        }
      } else {
        for (const inner of Array.from(child.children)) {
          const t = inner.tagName.toUpperCase();
          if (t === "DL" || t === "P") {
            yield* walk(inner, folderPath);
          }
        }
      }
    } else if (tag === "DL" || tag === "P" || tag === "H1") {
      yield* walk(child, folderPath);
    }
  }
}

/**
 * Regex-based fallback. Tracks <H3> folder depth so the result is equivalent
 * to the DOMParser path for the well-formed netscape-bookmark-file format.
 */
function regexParse(html: string): Bookmark[] {
  const out: Bookmark[] = [];
  const stack: string[] = [];
  // </DL> closes the most recent folder.
  const re =
    /<H3\b[^>]*>([\s\S]*?)<\/H3>|<A\s+([^>]*)>([\s\S]*?)<\/A>|<\/DL>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    if (m[1] !== undefined) {
      stack.push(decodeEntities(m[1].trim()));
    } else if (m[3] !== undefined) {
      const attrs = m[2];
      const text = decodeEntities(m[3].replace(/<[^>]+>/g, "").trim());
      const hrefMatch = /\bhref="([^"]*)"/i.exec(attrs);
      const url = hrefMatch ? hrefMatch[1] : "";
      const addDateMatch = /\badd_date="([^"]*)"/i.exec(attrs);
      const addDateRaw = addDateMatch ? parseInt(addDateMatch[1], 10) : NaN;
      if (!url) continue;
      out.push({
        title: text || url,
        url,
        addDate: Number.isFinite(addDateRaw) ? addDateRaw : undefined,
        folder: stack.length ? stack.join("/") : undefined,
      });
    } else {
      if (stack.length) stack.pop();
    }
  }
  return out;
}

export function parseBookmarksHtml(html: string): Bookmark[] {
  if (!html) return [];
  if (typeof DOMParser === "undefined") {
    return regexParse(html);
  }
  try {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const root = doc.querySelector("dl") ?? doc.body;
    return Array.from(walk(root, []));
  } catch {
    return regexParse(html);
  }
}

export function bookmarksToText(bms: Bookmark[]): string {
  return bms
    .map((b) => {
      const folder = b.folder ? ` [${b.folder}]` : "";
      return `# ${b.title}${folder}\n${b.url}${b.addDate ? `\nAdded: ${new Date(b.addDate * 1000).toISOString()}` : ""}`;
    })
    .join("\n\n");
}
