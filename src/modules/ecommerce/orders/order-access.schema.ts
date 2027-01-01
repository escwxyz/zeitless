import { z } from "zod";

/** What shows that an Order is theirs: its private link, or the Account they are signed in to. */
export const orderAccess = z.discriminatedUnion("by", [
  z.object({ by: z.literal("link"), token: z.string() }),
  z.object({ by: z.literal("account"), orderNumber: z.string() }),
]);

export type OrderAccess = z.infer<typeof orderAccess>;
