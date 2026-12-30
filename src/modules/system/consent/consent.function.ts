import { createServerFn } from "@tanstack/react-start";

import { consentChoice } from "./consent";

/** Records the visitor's cookie choice and applies it to the cookies they already have. */
export const setConsent = createServerFn({ method: "POST" })
  .validator(consentChoice)
  .handler(async ({ data }) => {
    const { writeConsent } = await import("./consent.server");

    writeConsent(data);
  });
