import { z } from "zod";

const orderNumber = z
  .string()
  .trim()
  .min(1, "Enter your Order number.")
  .max(40, "Enter the Order number from your confirmation email.");

const email = z.email("Enter the email address you ordered with.");
const token = z.string();

/** How a Customer finds an Order to withdraw from without its private link. */
export const withdrawalLookup = z.object({ orderNumber, email, token });

/** What they fill in for it. */
export const withdrawalLookupForm = withdrawalLookup.omit({ token: true });

/** What a Customer confirms. The law allows asking for no more, so there is no reason field. */
export const withdrawalForm = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter your name.")
    .max(200, "Enter a shorter name."),
  pieces: z
    .array(z.string())
    .min(1, "Choose at least one Piece to withdraw from."),
});

/** What shows that the Order is theirs: its private link, their Account, or its number and email. */
export const withdrawalSubmission = withdrawalForm.extend({
  access: z.discriminatedUnion("by", [
    z.object({ by: z.literal("link"), token }),
    z.object({ by: z.literal("account"), orderNumber }),
    z.object({ by: z.literal("email"), orderNumber, email, token }),
  ]),
});

export type WithdrawalFormInput = z.infer<typeof withdrawalForm>;
