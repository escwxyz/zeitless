import type { Address } from "@/modules/ecommerce/shipping/address.schema";

export interface Customer {
  email: string;
  /** The Customer's Account, when they are signed in. */
  accountId?: string | null;
}

export interface Cart {
  /** The Pieces the Customer intends to buy. */
  pieces: readonly string[];
  /** Where the Order ships to. Its country decides the Shipping Zone. */
  shippingAddress: Address;
  /** Who the Order is invoiced to, when that isn't the Shipping Address. */
  invoiceAddress?: Address | null;
}

export type StartCheckoutResult =
  | { kind: "started"; checkoutId: string; url: string }
  /** Pieces in the Cart that can't be bought any more. Nothing is held. */
  | { kind: "unavailable"; pieces: string[] }
  /** The Cart holds more Pieces from a Drop than its Drop Limit allows. Nothing is held. */
  | {
      kind: "drop-limit";
      drop: { id: string; name: string };
      limit: number;
      alreadyBought: number;
    };
