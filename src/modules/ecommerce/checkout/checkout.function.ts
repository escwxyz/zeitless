import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { CURRENCIES } from "@/modules/ecommerce/pricing/currencies";

import { deliverySchema } from "./checkout.schema";

/**
 * Starts a Checkout for the Cart: either Stripe's page to pay on, or what stops it, so the Cart
 * can drop the Pieces that are gone or explain the Drop Limit.
 */
export const startCheckout = createServerFn({ method: "POST" })
  .validator(
    z.object({
      delivery: deliverySchema,
      pieces: z.array(z.string()).min(1).max(50),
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

    const { email, ...shippingAddress } = data.delivery;

    const session = await getAuth().api.getSession({
      headers: getRequestHeaders(),
    });

    const commerce = await getCommerce();

    try {
      return await commerce.startCheckout(
        // Signed in, the Order goes to the Account and its email
        session === null
          ? { email }
          : { email: session.user.email, accountId: session.user.id },
        { pieces: data.pieces, shippingAddress },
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

/**
 * What the Customer sees when Stripe sends them back. Stripe's session ID, which only they were
 * given, shows them their Order without the private link, which stays in the confirmation email.
 */
export const confirmCheckout = createServerFn({ method: "POST" })
  .validator(z.object({ session: z.string().min(1).max(200) }))
  .handler(async ({ data }) => {
    const [
      { getCommerce },
      { shopPayload },
      { relationId },
      { ORDER_FIELDS, orderView },
    ] = await Promise.all([
      import("@/modules/ecommerce/commerce/runtime.server"),
      import("@/lib/payload.server"),
      import("@/lib/relations"),
      import("@/modules/ecommerce/orders/order-view.server"),
    ]);

    const commerce = await getCommerce();
    const checkout = await commerce.confirmCheckout(data.session);

    if (
      checkout === null ||
      checkout.state === "abandoned" ||
      checkout.state === "expired"
    ) {
      return { kind: "unconfirmed" as const };
    }

    const orderId = relationId(checkout.order);

    if (orderId === undefined) {
      return { kind: "pending" as const };
    }

    const payload = await shopPayload();

    const order = await payload.findByID({
      collection: "orders",
      id: orderId,
      depth: 0,
      select: { ...ORDER_FIELDS, email: true },
      overrideAccess: true,
    });

    return {
      kind: "paid" as const,
      email: order.email,
      order: await orderView(payload, order),
    };
  });

export type CheckoutConfirmation = Awaited<ReturnType<typeof confirmCheckout>>;
