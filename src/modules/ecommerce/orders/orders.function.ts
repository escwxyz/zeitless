import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { pageNotFound } from "@/lib/not-found";
import { HUMAN_CHECK_FAILED } from "@/modules/system/human-check/human-check";

import { orderAccess } from "./order-access.schema";
import { withdrawalLookup, withdrawalSubmission } from "./withdrawal.schema";

const ORDER_GONE =
  "We can't find this Order any more. Reload the page and try again.";

// Any other text finds no Order, which is a 404 like a link that never existed
const tokenInput = z.object({ token: z.string() });

export const getOrderByLink = createServerFn({ method: "GET" })
  .validator(tokenInput)
  .handler(async ({ data: { token } }) => {
    const [{ getCommerce }, { orderView }, { shopPayload }] = await Promise.all(
      [
        import("@/modules/ecommerce/commerce/runtime.server"),
        import("./order-view.server"),
        import("@/lib/payload.server"),
      ]
    );

    const commerce = await getCommerce();
    const order = await commerce.findOrderByLink(token);

    if (order === null) {
      pageNotFound();
    }

    return {
      order: await orderView(await shopPayload(), order),
      readAt: new Date().toISOString(),
    };
  });

/** The Customer cancels inside the Cancellation Window. Resolves to an error to show, or `null`. */
export const cancelOrder = createServerFn({ method: "POST" })
  .validator(orderAccess)
  .handler(async ({ data: access }) => {
    const [{ getCommerce }, { CommerceError }, { findAccessibleOrder }] =
      await Promise.all([
        import("@/modules/ecommerce/commerce/runtime.server"),
        import("@/modules/ecommerce/commerce/commerce-error"),
        import("./order-access.server"),
      ]);

    const commerce = await getCommerce();
    const order = await findAccessibleOrder(commerce, access);

    if (order === null) {
      return ORDER_GONE;
    }

    try {
      await commerce.cancelOrder(order.id, { by: "customer" });

      return null;
    } catch (error) {
      if (error instanceof CommerceError) {
        return error.message;
      }

      throw error;
    }
  });

/** The signed-in Account's Orders, newest first, or `null` when nobody is signed in. */
export const getAccountOrders = createServerFn({ method: "GET" }).handler(
  async () => {
    const [{ currentSession }, { accountOrderList }, { shopPayload }] =
      await Promise.all([
        import("@/modules/system/auth/session.server"),
        import("./account-orders.server"),
        import("@/lib/payload.server"),
      ]);

    const session = await currentSession();

    if (session === null) {
      return null;
    }

    const { user } = session;

    // Guest Orders placed with this email since it was verified
    if (user.emailVerified) {
      const { getCommerce } =
        await import("@/modules/ecommerce/commerce/runtime.server");

      const commerce = await getCommerce();

      await commerce.attachGuestOrders(user.email, user.id);
    }

    return await accountOrderList(await shopPayload(), user.id);
  }
);

/** One of the signed-in Account's Orders, or `null` when nobody is signed in. */
export const getAccountOrder = createServerFn({ method: "GET" })
  .validator(z.object({ orderNumber: z.string() }))
  .handler(async ({ data: { orderNumber } }) => {
    const [
      { getCommerce },
      { currentSession },
      { orderView },
      { shopPayload },
    ] = await Promise.all([
      import("@/modules/ecommerce/commerce/runtime.server"),
      import("@/modules/system/auth/session.server"),
      import("./order-view.server"),
      import("@/lib/payload.server"),
    ]);

    const session = await currentSession();

    if (session === null) {
      return null;
    }

    const commerce = await getCommerce();

    const order = await commerce.findOrderByNumber(orderNumber, {
      accountId: session.user.id,
    });

    if (order === null) {
      pageNotFound();
    }

    return {
      order: await orderView(await shopPayload(), order),
      readAt: new Date().toISOString(),
    };
  });

/** The Withdrawal page's first step: the Order with this number and email address. */
export const findOrderToWithdraw = createServerFn({ method: "POST" })
  .validator(withdrawalLookup)
  .handler(async ({ data: { email, orderNumber, token } }) => {
    const [
      { getCommerce },
      { orderView },
      { shopPayload },
      { isHumanRequest },
    ] = await Promise.all([
      import("@/modules/ecommerce/commerce/runtime.server"),
      import("./order-view.server"),
      import("@/lib/payload.server"),
      import("@/modules/system/human-check/request.server"),
    ]);

    if (!(await isHumanRequest(token, "withdrawal"))) {
      return { error: HUMAN_CHECK_FAILED, order: null };
    }

    const commerce = await getCommerce();
    const order = await commerce.findOrderByNumber(orderNumber, { email });

    if (order === null) {
      return { error: null, order: null };
    }

    const view = await orderView(await shopPayload(), order);

    // Not the rest of the Order: a number and an email address are weaker proof than its link
    return {
      error: null,
      order: {
        orderNumber: view.orderNumber,
        email: view.email,
        withdrawal: view.withdrawal,
      },
    };
  });

/** The Customer confirms their Withdrawal. Resolves to an error to show, or `null`. */
export const withdrawFromOrder = createServerFn({ method: "POST" })
  .validator(withdrawalSubmission)
  .handler(async ({ data: { access, name, pieces } }) => {
    const [
      { getCommerce },
      { CommerceError },
      { findAccessibleOrder },
      { isHumanRequest },
    ] = await Promise.all([
      import("@/modules/ecommerce/commerce/runtime.server"),
      import("@/modules/ecommerce/commerce/commerce-error"),
      import("./order-access.server"),
      import("@/modules/system/human-check/request.server"),
    ]);

    if (
      access.by === "email" &&
      !(await isHumanRequest(access.token, "withdrawal"))
    ) {
      return HUMAN_CHECK_FAILED;
    }

    const commerce = await getCommerce();

    const order =
      access.by === "email"
        ? await commerce.findOrderByNumber(access.orderNumber, access)
        : await findAccessibleOrder(commerce, access);

    if (order === null) {
      return ORDER_GONE;
    }

    try {
      await commerce.requestWithdrawal(order.id, { name, pieces });

      return null;
    } catch (error) {
      if (error instanceof CommerceError) {
        return error.message;
      }

      throw error;
    }
  });
