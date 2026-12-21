import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/** An explicit opt-in to be emailed when a Drop is released. */
export const remindMeOfDrop = createServerFn({ method: "POST" })
  .validator(
    z.object({
      email: z.email(),
      drop: z.string(),
      consent: z.literal(true),
    })
  )
  .handler(async ({ data }) => {
    const [{ getCommerce }, { CommerceError }] = await Promise.all([
      import("@/modules/ecommerce/commerce/runtime.server"),
      import("@/modules/ecommerce/commerce/commerce-error"),
    ]);

    const commerce = await getCommerce();

    try {
      await commerce.subscribeToDrop(data.email, data.drop);

      return null;
    } catch (error) {
      if (error instanceof CommerceError) {
        return error.message;
      }

      throw error;
    }
  });
