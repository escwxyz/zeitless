import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { DEFAULT_SITE } from "@/modules/system/site/site-defaults";

import { Wordmark } from "./wordmark";

import styles from "@/styles.css?url";

/**
 * A storefront page without the layout, for when no route matched or the layout itself failed.
 * It brings its own stylesheet and reads no loader data, because neither can be relied on.
 */
export function StandalonePage({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="bg-surface text-ink flex min-h-dvh flex-col">
      <title>{`${title} · ${DEFAULT_SITE.name}`}</title>
      <link href={styles} precedence="default" rel="stylesheet" />
      <header className="border-hairline border-b px-5 py-4 md:px-10">
        <Link
          aria-label={`${DEFAULT_SITE.name} Archive home`}
          className="inline-flex min-h-10 items-center"
          to="/"
        >
          <Wordmark name={DEFAULT_SITE.name} />
        </Link>
      </header>
      {children}
    </div>
  );
}
