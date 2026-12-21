import { z } from "zod";

import { formParser } from "@/lib/form";

export const parseReminderForm = formParser({
  email: z.email({ error: "Enter your email address." }),
  consent: z.literal("on", { error: "Tick the box to agree to the reminder." }),
});
