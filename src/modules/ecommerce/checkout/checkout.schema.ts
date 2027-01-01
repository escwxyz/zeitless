import { z } from "zod";

import { addressSchema } from "@/modules/ecommerce/shipping/address.schema";

/** Who the Order is for and where it ships, as the Cart's form and the server both check it. */
export const deliverySchema = z.object({
  email: z.email({ error: "Enter your email address." }),
  shippingAddress: addressSchema,
  /** `null` when it is the Shipping Address. */
  invoiceAddress: addressSchema.nullable(),
});

/** What the Cart's form holds: plain text, before `deliverySchema` checks it. */
export type DeliveryInput = z.input<typeof deliverySchema>;
