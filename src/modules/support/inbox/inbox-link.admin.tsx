import { Link } from "@payloadcms/ui";
import type { ServerProps } from "payload";
import { formatAdminURL } from "payload/shared";

import styles from "./inbox-link.module.css";

/** Leads to the inbox, above the collections in the navigation. */
export function InboxLink({ payload }: ServerProps) {
  return (
    <Link
      className={styles.link}
      href={formatAdminURL({
        adminRoute: payload.config.routes.admin,
        path: "/inbox",
      })}
    >
      Inbox
    </Link>
  );
}
