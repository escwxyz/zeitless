import { z } from "zod";

import { formParser } from "@/lib/form";

export const parseSignUpForm = formParser({
  email: z.email({ error: "Enter your email address." }),
});
