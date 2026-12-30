import {
  createCsrfMiddleware,
  createMiddleware,
  createStart,
} from "@tanstack/react-start";

import { FAULT_MESSAGE } from "@/modules/system/errors/fault";

const reportFailures = createMiddleware({ type: "function" }).server(
  async ({ next, serverFnMeta }) => {
    try {
      return await next();
    } catch (error) {
      // Redirects and "not found" are thrown too, and aren't failures
      if (!(error instanceof Error)) {
        throw error;
      }

      const { isRefusal, reportServerError } =
        await import("@/modules/system/errors/report-error.server");

      reportServerError(error, `server function ${serverFnMeta.name}`);

      if (import.meta.env.DEV || isRefusal(error)) {
        throw error;
      }

      // Start sends the message of whatever is thrown to the browser
      console.error("Server function failed", serverFnMeta.name, error);

      throw new Error(FAULT_MESSAGE, { cause: error });
    }
  }
);

export const startInstance = createStart(() => ({
  requestMiddleware: [
    // Start adds this by itself only while there is no start.ts
    createCsrfMiddleware({
      filter: ({ handlerType }) => handlerType === "serverFn",
    }),
  ],
  functionMiddleware: [reportFailures],
}));
