import {
  payloadParseSearch,
  payloadStringifySearch,
} from "@payloadcms/tanstack-start/shared";
import { createRouter } from "@tanstack/react-router";

import { DefaultError, DefaultNotFound } from "@/components/default-boundaries";
import { reportError } from "@/modules/system/analytics/analytics";

import { routeTree } from "./routeTree.gen";

export function getRouter() {
  return createRouter({
    defaultErrorComponent: DefaultError,
    defaultOnCatch: (error) => {
      if (error instanceof Error) {
        reportError(error);
      }
    },
    defaultNotFoundComponent: DefaultNotFound,
    // Hovering or touching a link loads its page early. Routes opt out with `preload: false`.
    defaultPreload: "intent",
    parseSearch: payloadParseSearch,
    routeTree,
    scrollRestoration: true,
    // Overrides the smooth scrolling in styles.css, which would glide through a newly opened page
    scrollRestorationBehavior: "instant",
    // By default a scroller keeps its position on the next page that has one in the same place, so
    // a Piece's photos would open at the last Piece's. Going back still restores them.
    scrollToTopSelectors: ["[data-photo-strip]"],
    stringifySearch: payloadStringifySearch,
  });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
