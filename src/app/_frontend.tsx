/// <reference types="vite/client" />

import { createFileRoute, Outlet } from "@tanstack/react-router";

import { LayoutError } from "@/components/default-boundaries";
import { DeferredPanels } from "@/components/shop/deferred-panels";
import { SHOP_HEAD_LINKS } from "@/components/shop/head-links";
import { Hud } from "@/components/shop/hud";
import { OffTheLine } from "@/components/shop/off-the-line";
import { SiteFooter } from "@/components/shop/site-footer";
import { getShell } from "@/modules/ecommerce/catalogue/catalogue.function";
import { Chat } from "@/modules/support/conversations/chat.component";
import { Analytics } from "@/modules/system/analytics/analytics.component";
import { loadCurrentUser } from "@/modules/system/auth/current-user";
import { CookieBanner } from "@/modules/system/consent/cookie-banner.component";

function FrontendLayout() {
  return (
    <div
      className="bg-surface text-ink flex min-h-dvh flex-col focus:outline-none"
      id="storefront-top"
      tabIndex={-1}
    >
      <a
        className="eyebrow bg-ink text-surface-elevated sr-only z-50 px-4 py-3 focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        href="#main"
      >
        Skip to content
      </a>
      <Analytics />
      <CookieBanner />
      <Hud />
      <div className="flex-1">
        <Outlet />
      </div>
      <SiteFooter />
      <Chat />
      <DeferredPanels />
    </div>
  );
}

export const Route = createFileRoute("/_frontend")({
  beforeLoad: async () => ({ currentUser: await loadCurrentUser() }),
  loader: async () => await getShell(),
  component: FrontendLayout,
  errorComponent: LayoutError,
  notFoundComponent: OffTheLine,
  head: ({ loaderData }) => ({
    links: SHOP_HEAD_LINKS,
    // A page's own title and description win over these
    meta: [
      { name: "theme-color", content: "#f8f7f3" },
      { name: "apple-mobile-web-app-title", content: "zeitless" },
      ...(loaderData === undefined
        ? []
        : [
            { title: `${loaderData.site.name} · ${loaderData.site.tagline}` },
            { name: "description", content: loaderData.site.description },
          ]),
    ],
  }),
});
