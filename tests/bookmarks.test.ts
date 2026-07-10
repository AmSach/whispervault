import { describe, it, expect } from "vitest";
import { parseBookmarksHtml, bookmarksToText } from "../src/lib/ingestion/bookmarks";

describe("parseBookmarksHtml", () => {
  it("parses a minimal Chrome export", () => {
    const html = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<DL><p>
<DT><H3>Reading list</H3>
<DL><p>
<DT><A HREF="https://example.com" ADD_DATE="1700000000">Example</A>
</DL><p>
</DL><p>`;
    const bms = parseBookmarksHtml(html);
    expect(bms.length).toBeGreaterThanOrEqual(1);
    const link = bms.find((b) => b.url === "https://example.com");
    expect(link).toBeTruthy();
    expect(link!.title).toBe("Example");
    expect(link!.addDate).toBe(1700000000);
    expect(link!.folder).toBe("Reading list");
  });

  it("decodes common HTML entities in titles", () => {
    const html = `<DL><p>
<DT><A HREF="https://x.com">Tom &amp; Jerry &lt;3</A>
</DL><p>`;
    const bms = parseBookmarksHtml(html);
    const link = bms.find((b) => b.url === "https://x.com");
    expect(link).toBeTruthy();
    expect(link!.title).toBe("Tom & Jerry <3");
  });

  it("skips entries with empty hrefs", () => {
    const html = `<DL><p>
<DT><A HREF="">Empty</A>
<DT><A HREF="https://ok">OK</A>
</DL><p>`;
    const bms = parseBookmarksHtml(html);
    const ok = bms.find((b) => b.url === "https://ok");
    expect(ok).toBeTruthy();
  });

  it("handles nested folders", () => {
    const html = `<DL><p>
<DT><H3>A</H3>
<DL><p>
<DT><H3>B</H3>
<DL><p>
<DT><A HREF="https://x">Deep link</A>
</DL><p>
</DL><p>
</DL><p>`;
    const bms = parseBookmarksHtml(html);
    const link = bms.find((b) => b.url === "https://x");
    expect(link).toBeTruthy();
    expect(link!.folder).toBe("A/B");
  });

  it("returns an empty array for empty input", () => {
    expect(parseBookmarksHtml("")).toEqual([]);
    expect(parseBookmarksHtml("<DL><p></DL><p>")).toEqual([]);
  });
});

describe("bookmarksToText", () => {
  it("renders bookmarks as markdown-ish blocks", () => {
    const out = bookmarksToText([
      { title: "X", url: "https://x", folder: "Saved" },
    ]);
    expect(out).toContain("# X");
    expect(out).toContain("Saved");
    expect(out).toContain("https://x");
  });

  it("handles an empty list", () => {
    expect(bookmarksToText([])).toBe("");
  });
});
