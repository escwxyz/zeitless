import { createFileRoute } from "@tanstack/react-router";

async function sitemap() {
  const [{ env }, { shopPayload }, { sitemapEntries, sitemapXml }] =
    await Promise.all([
      import("cloudflare:workers"),
      import("@/lib/payload.server"),
      import("@/modules/system/site/sitemap.server"),
    ]);

  const entries = await sitemapEntries(await shopPayload());

  return new Response(sitemapXml(entries, env.SHOP_URL), {
    headers: {
      "content-type": "application/xml; charset=utf-8",
      "cache-control": "public, max-age=3600",
    },
  });
}

export const Route = createFileRoute("/sitemap.xml")({
  server: { handlers: { GET: sitemap } },
});
