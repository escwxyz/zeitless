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
    stringifySearch: payloadStringifySearch,
  });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
