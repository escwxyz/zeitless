/// <reference types="vite/client" />

import { createFileRoute, Outlet } from "@tanstack/react-router";

import { LayoutError } from "@/components/default-boundaries";
import { CartFlights } from "@/components/shop/cart-flights";
import { CartPanel } from "@/components/shop/cart-panel";
import { FilterPalette } from "@/components/shop/filter-palette";
import { Hud } from "@/components/shop/hud";
import { MobileMenu } from "@/components/shop/mobile-menu";
import { OffTheLine } from "@/components/shop/off-the-line";
import { SearchOverlay } from "@/components/shop/search-overlay";
import { SiteFooter } from "@/components/shop/site-footer";
import { getShell } from "@/modules/ecommerce/catalogue/catalogue.function";
import { loadCurrentUser } from "@/modules/system/auth/current-user";

import styles from "../styles.css?url";

function FrontendLayout() {
  return (
    <div className="bg-surface text-ink flex min-h-dvh flex-col">
      <a
        className="eyebrow bg-ink text-surface-elevated sr-only z-50 px-4 py-3 focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        href="#main"
      >
        Skip to content
      </a>
      <Hud />
      <div className="flex-1">
        <Outlet />
      </div>
      <SiteFooter />
      <CartPanel />
      <FilterPalette />
      <SearchOverlay />
      <MobileMenu />
      <CartFlights />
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
    links: [
      { rel: "stylesheet", href: styles },
      // From `public/`. The admin has its own icons.
      {
        rel: "icon",
        type: "image/png",
        href: "/favicon-96x96.png",
        sizes: "96x96",
      },
      { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
      { rel: "shortcut icon", href: "/favicon.ico" },
      {
        rel: "apple-touch-icon",
        sizes: "180x180",
        href: "/apple-touch-icon.png",
      },
      { rel: "manifest", href: "/site.webmanifest" },
    ],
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
