import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { CURRENCIES } from "./currencies";

/** Remembers the visitor's chosen currency for a year. */
export const setCurrency = createServerFn({ method: "POST" })
  .validator(z.object({ currency: z.enum(CURRENCIES) }))
  .handler(async ({ data: { currency } }) => {
    const [{ setCookie }, { CURRENCY_COOKIE }] = await Promise.all([
      import("@tanstack/react-start/server"),
      import("./visitor-currency.server"),
    ]);

    setCookie(CURRENCY_COOKIE, currency, {
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      sameSite: "lax",
      secure: true,
    });
  });
