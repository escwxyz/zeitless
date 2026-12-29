import { Link } from "@payloadcms/ui";
import type { ServerProps } from "payload";
import { formatAdminURL } from "payload/shared";

import { cn } from "@/lib/utils";

import { DEFAULT_SITE } from "./site-defaults";

import styles from "./brand.module.css";

/** The double Z of the favicon, as strokes that take the admin theme's text color. */
function BrandMark() {
  return (
    <svg
      aria-hidden="true"
      className={styles.mark}
      fill="none"
      viewBox="0 0 312 398"
    >
      <path
        d="M156.2 165.3 37.5 7h237L14 355h284L180.7 199.3M14 43h284L37.5 391h237"
        stroke="currentColor"
        strokeWidth="14"
      />
      {/* The two diagonals that stop short of the crossing, cut parallel to it */}
      <path
        d="M0 36 113.25 187 122 175.3 17.5 36ZM288.5 398 171.5 242 162.8 253.7 271 398Z"
        fill="currentColor"
      />
    </svg>
  );
}

/** Stands in for Payload's logo on the login and email verification pages. */
export function AdminLogo() {
  return (
    <div className={cn(styles.brand, styles.logo)}>
      <BrandMark />
      <span className={styles.name}>{DEFAULT_SITE.name}</span>
    </div>
  );
}

/**
 * The shop's mark above the navigation, linking to the dashboard. Payload 4 has a
 * `graphics.Icon` setting for this but no longer renders it.
 */
export function AdminNavBrand({ payload }: ServerProps) {
  return (
    <Link
      className={cn(styles.brand, styles.nav)}
      href={formatAdminURL({
        adminRoute: payload.config.routes.admin,
        path: "",
      })}
    >
      <BrandMark />
      <span className={styles.name}>{DEFAULT_SITE.name}</span>
    </Link>
  );
}
