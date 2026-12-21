import { z } from "zod";

import { formParser } from "@/lib/form";

/** The Cart's email field, for a Guest's Checkout. */
export const parseEmailForm = formParser({
  email: z.email({ error: "Enter your email address." }),
});
