import { createFileRoute } from "@tanstack/react-router";

import { robotsTxt } from "@/modules/system/site/robots";

async function robots() {
  const { env } = await import("cloudflare:workers");

  return new Response(robotsTxt(env.SHOP_URL), {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=3600",
    },
  });
}

export const Route = createFileRoute("/robots.txt")({
  server: { handlers: { GET: robots } },
});
