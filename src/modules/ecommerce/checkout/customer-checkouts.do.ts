import { DurableObject } from "cloudflare:workers";

import { CommerceError } from "@/modules/ecommerce/commerce/commerce-error";
import { commerceDependencies } from "@/modules/ecommerce/commerce/runtime.server";
import type { Currency } from "@/modules/ecommerce/pricing/currencies";

import { createCheckout } from "./checkout.server";
import type { Cart, Customer, StartCheckoutResult } from "./checkout.server";

const ACTIVE = "active";

/** One per Customer. Serialize the entire replacement, including external I/O. */
export class CustomerCheckouts extends DurableObject<Env> {
  async start(
    customer: Customer,
    cart: Cart,
    currency: Currency
  ): Promise<StartCheckoutResult | { error: string; message: string }> {
    return await this.ctx.blockConcurrencyWhile(async () => {
      try {
        const checkout = createCheckout(await commerceDependencies());
        const previous = await this.ctx.storage.get<string>(ACTIVE);

        if (
          previous !== undefined &&
          !(await checkout.abandonCheckout(previous))
        ) {
          const prior = await checkout.findCheckout(previous);

          if (prior?.state === "active") {
            throw new CommerceError(
              "payment-pending",
              "Your previous payment is still being checked. Please try again later."
            );
          }
        }

        const id = crypto.randomUUID();
        await this.ctx.storage.put(ACTIVE, id);

        return await checkout.startForCustomer(customer, cart, currency, id);
      } catch (error) {
        if (error instanceof CommerceError) {
          return { error: error.code, message: error.message };
        }

        throw error;
      }
    });
  }
}
