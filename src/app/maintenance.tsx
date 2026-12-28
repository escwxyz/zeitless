import { createFileRoute } from "@tanstack/react-router";

import { SHOP_HEAD_LINKS } from "@/components/shop/head-links";
import { ArchivalCanvas } from "@/components/shop/shaders/archival-canvas";
import { Wordmark } from "@/components/shop/wordmark";
import { DEFAULT_SITE } from "@/modules/system/site/site-defaults";

/**
 * What every storefront address leads to while the shop is closed (`MAINTENANCE_MODE` in
 * wrangler.jsonc). Outside the storefront layout, so it reads nothing from the database. It has no
 * links into the shop: the router would follow them in the browser, past the Worker's redirect.
 */
function MaintenancePage() {
  return (
    <div className="bg-surface text-ink flex min-h-dvh flex-col">
      <header className="border-hairline flex h-16 items-center justify-center border-b px-4">
        <Wordmark name={DEFAULT_SITE.name} tagline={false} />
      </header>

      <main className="relative flex flex-1 overflow-hidden" id="main">
        <ArchivalCanvas variant="hero" />
        <div className="maintenance-copy relative z-10 mx-auto flex w-full max-w-[1440px] flex-col items-start justify-end gap-5 px-4 pt-16 pb-24 sm:gap-7 sm:px-5 md:px-10 md:pb-22">
          <p className="eyebrow text-ink-muted">Opening Soon</p>
          <h1 className="font-editorial text-display text-ink max-w-[14ch] tracking-tight">
            The archive is <em className="font-normal italic">not yet</em> open.
          </h1>
          <p className="text-ink-secondary max-w-[54ch] text-base leading-relaxed text-pretty md:text-lg">
            We are still preparing the shop. Every Piece is one of one, so each
            is documented and measured flat before it goes on sale. Please come
            back soon.
          </p>
        </div>
      </main>

      <footer className="border-hairline border-t px-4 py-6 sm:px-5 md:px-10">
        <p className="meta-mono text-ink-muted mx-auto max-w-[1360px] uppercase">
          {DEFAULT_SITE.name} Archive · Germany
        </p>
      </footer>
    </div>
  );
}

export const Route = createFileRoute("/maintenance")({
  component: MaintenancePage,
  head: () => ({
    links: SHOP_HEAD_LINKS,
    meta: [
      { title: `Opening Soon · ${DEFAULT_SITE.name}` },
      { name: "description", content: DEFAULT_SITE.description },
      { name: "robots", content: "noindex" },
      { name: "theme-color", content: "#f8f7f3" },
      { name: "apple-mobile-web-app-title", content: "zeitless" },
    ],
  }),
});
