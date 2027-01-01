import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// next/font only exists once Next's compiler has rewritten it.
vi.mock("@/app/fonts", () => ({ displayFont: { variable: "font-var" } }));
vi.mock("@/lib/analytics", () => ({ default: { capture: vi.fn() } }));

const route = vi.hoisted(() => ({ pathname: "/", segments: [] as string[] }));
vi.mock("next/navigation", () => ({
  usePathname: () => route.pathname,
  useSelectedLayoutSegments: () => route.segments,
}));

import Navbar from "./Navbar";

/** The header's links, as "text -> href", for a page at `pathname` with `segments` under the layout. */
function links(pathname: string, segments: string[]) {
  Object.assign(route, { pathname, segments });
  const html = renderToStaticMarkup(createElement(Navbar));
  return [...html.matchAll(/<a\b[^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/g)].map(
    ([, href, inner]) => `${inner.replace(/<[^>]+>/g, "").trim()} -> ${href}`,
  );
}

const NEW_REPORT = "New report -> /";

describe("Navbar", () => {
  it("has no New report link on the home page, which is where a new report starts", () => {
    expect(links("/", [])).not.toContain(NEW_REPORT);
  });

  // Vercel rebuilds the home page each hour as "/index". The browser then
  // renders it as "/", and a header that differs between the two fails to
  // hydrate: React error 418 on every visit until the next deploy.
  it("is the same header when the hourly rebuild calls the home page /index", () => {
    expect(links("/index", [])).toEqual(links("/", []));
  });

  it("links back to a new report from every other page", () => {
    expect(links("/guides", ["guides"])).toContain(NEW_REPORT);
    expect(links("/analyze/ZjKgNYxVcAqR8pGJ", ["analyze", "ZjKgNYxVcAqR8pGJ"])).toContain(NEW_REPORT);
    expect(links("/no-such-page", ["/_not-found"])).toContain(NEW_REPORT);
  });

  it("marks the section a page is in", () => {
    Object.assign(route, { pathname: "/guides/warrior", segments: ["guides", "warrior"] });
    const html = renderToStaticMarkup(createElement(Navbar));
    expect(html).toMatch(/<a\b[^>]*aria-current="page"[^>]*href="\/guides"|<a\b[^>]*href="\/guides"[^>]*aria-current="page"/);
  });
});
