import styles from "@/styles.css?url";

/** The stylesheet and icons of every page but the admin's, which has its own. */
export const SHOP_HEAD_LINKS = [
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
