import headingFont from "@fontsource-variable/bodoni-moda/files/bodoni-moda-latin-opsz-normal.woff2?url";
import textFont from "@fontsource-variable/hanken-grotesk/files/hanken-grotesk-latin-wght-normal.woff2?url";

import styles from "@/styles.css?url";

/** The stylesheet and icons of every page but the admin's, which has its own. */
export const SHOP_HEAD_LINKS = [
  // Otherwise the browser only finds the fonts once it has read the stylesheet
  ...[headingFont, textFont].map((href) => ({
    rel: "preload",
    as: "font",
    type: "font/woff2",
    href,
    // Fonts are always fetched this way, even from the same origin
    crossOrigin: "anonymous" as const,
  })),
  { rel: "stylesheet", href: styles },
  // From `public/`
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
];
