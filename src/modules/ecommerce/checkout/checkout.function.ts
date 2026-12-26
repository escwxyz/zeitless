import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { CURRENCIES } from "@/modules/ecommerce/pricing/currencies";
import { isCountryCode } from "@/modules/ecommerce/shipping/countries";
import { countryCode } from "@/modules/ecommerce/shipping/shipping.schema";

/**
 * Starts a Checkout for the Cart: either Stripe's page to pay on, or what stops it, so the Cart
 * can drop the Pieces that are gone or explain the Drop Limit.
 */
export const startCheckout = createServerFn({ method: "POST" })
  .validator(
    z.object({
      email: z.email(),
      pieces: z.array(z.string()).min(1).max(50),
      country: countryCode,
      currency: z.enum(CURRENCIES),
    })
  )
  .handler(async ({ data }) => {
    const [
      { getRequestHeaders },
      { getAuth },
      { getCommerce },
      { CommerceError },
    ] = await Promise.all([
      import("@tanstack/react-start/server"),
      import("@/modules/system/auth/auth.server"),
      import("@/modules/ecommerce/commerce/runtime.server"),
      import("@/modules/ecommerce/commerce/commerce-error"),
    ]);

    if (!isCountryCode(data.country)) {
      return { kind: "error" as const, message: "Choose a country." };
    }

    const session = await getAuth().api.getSession({
      headers: getRequestHeaders(),
    });

    const commerce = await getCommerce();

    try {
      return await commerce.startCheckout(
        // Signed in, the Order goes to the Account and its email
        session === null
          ? { email: data.email }
          : { email: session.user.email, accountId: session.user.id },
        { pieces: data.pieces, country: data.country },
        data.currency
      );
    } catch (error) {
      if (error instanceof CommerceError) {
        return { kind: "error" as const, message: error.message };
      }

      throw error;
    }
  });

export type CheckoutResult = Awaited<ReturnType<typeof startCheckout>>;

/** The Customer came back from Stripe's page without paying: their Pieces are released. */
export const abandonCheckout = createServerFn({ method: "POST" })
  .validator(z.object({ checkout: z.string(), token: z.string() }))
  .handler(async ({ data }) => {
    const { getCommerce } =
      await import("@/modules/ecommerce/commerce/runtime.server");

    const commerce = await getCommerce();

    return await commerce.abandonCheckout(data.checkout, { token: data.token });
  });
