import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { HUMAN_CHECK_FAILED } from "@/modules/system/human-check/human-check";

/** An explicit opt-in to be emailed when a Drop is released. */
export const remindMeOfDrop = createServerFn({ method: "POST" })
  .validator(
    z.object({
      email: z.email(),
      drop: z.string(),
      consent: z.literal(true),
      token: z.string(),
    })
  )
  .handler(async ({ data }) => {
    const [{ getCommerce }, { CommerceError }, { isHumanRequest }] =
      await Promise.all([
        import("@/modules/ecommerce/commerce/runtime.server"),
        import("@/modules/ecommerce/commerce/commerce-error"),
        import("@/modules/system/human-check/request.server"),
      ]);

    if (!(await isHumanRequest(data.token, "drop-reminder"))) {
      return HUMAN_CHECK_FAILED;
    }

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
