import type { ErrorComponentProps } from "@tanstack/react-router";
import { useMatches } from "@tanstack/react-router";

import { OffTheLine } from "@/components/shop/off-the-line";
import { OutOfOrder } from "@/components/shop/out-of-order";
import { StandalonePage } from "@/components/shop/standalone-page";

import styles from "./default-boundaries.module.css";

type Area = "admin" | "storefront" | "unmatched";

/** Which layout surrounds the boundary. The admin panel must not load the storefront's CSS. */
function useArea(): Area {
  return useMatches({
    select: (matches): Area => {
      if (matches.some(({ routeId }) => routeId.startsWith("/_payload"))) {
        return "admin";
      }

      return matches.some(({ routeId }) => routeId === "/_frontend")
        ? "storefront"
        : "unmatched";
    },
  });
}

function PlainMessage({ title, body }: { title: string; body: string }) {
  return (
    <div className={styles.message}>
      <h1>{title}</h1>
      <p>{body}</p>
      <a href="/admin">Back to the dashboard</a>
    </div>
  );
}

/** The router's 404 for routes without a `notFoundComponent`, and for URLs no route matches. */
export function DefaultNotFound() {
  const area = useArea();

  if (area === "admin") {
    return (
      <PlainMessage
        body="The page you requested does not exist."
        title="404 — Page not found"
      />
    );
  }

  return area === "storefront" ? (
    <OffTheLine />
  ) : (
    <StandalonePage title="Not Found">
      <OffTheLine />
    </StandalonePage>
  );
}

/** The storefront layout's own error page: its header and footer need data that failed to load. */
export function LayoutError({ error }: ErrorComponentProps) {
  return (
    <StandalonePage title="Something Broke">
      <OutOfOrder error={error} />
    </StandalonePage>
  );
}

/** The router's 500 for routes without an `errorComponent`. Inside a layout, the layout stays. */
export function DefaultError(props: ErrorComponentProps) {
  const area = useArea();

  if (area === "admin") {
    return (
      <PlainMessage
        body="This page failed to load. Reload it to try again."
        title="500 — Something went wrong"
      />
    );
  }

  return area === "storefront" ? (
    <OutOfOrder error={props.error} />
  ) : (
    <LayoutError {...props} />
  );
}
