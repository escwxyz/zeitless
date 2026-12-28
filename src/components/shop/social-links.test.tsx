import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";

describe("Footer social links", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("omits unconfigured profiles and rejects URLs in place of handles", async () => {
    vi.stubEnv("VITE_INSTAGRAM_HANDLE", "");
    vi.stubEnv("VITE_PINTEREST_HANDLE", "https://example.com");
    vi.stubEnv("VITE_TIKTOK_HANDLE", undefined);
    const { SocialLinks } = await import("./social-links");

    expect(renderToStaticMarkup(<SocialLinks />)).toBe("");
  });

  it("uses each platform's profile URL and an accessible name", async () => {
    vi.stubEnv("VITE_INSTAGRAM_HANDLE", "preview_1");
    vi.stubEnv("VITE_PINTEREST_HANDLE", "preview2");
    vi.stubEnv("VITE_TIKTOK_HANDLE", "preview.3");
    const { SocialLinks } = await import("./social-links");
    const html = renderToStaticMarkup(<SocialLinks />);

    expect(html.match(/aria-label="[^"]+"/gu)).toStrictEqual([
      'aria-label="Social media"',
      'aria-label="Instagram"',
      'aria-label="Pinterest"',
      'aria-label="TikTok"',
    ]);
    expect(html).toContain('href="https://www.instagram.com/preview_1"');
    expect(html).toContain('href="https://www.pinterest.com/preview2"');
    expect(html).toContain('href="https://www.tiktok.com/@preview.3"');
  });
});
