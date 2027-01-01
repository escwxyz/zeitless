import type { Customer } from "@/payload-types";

import { addressSchema } from "./address.schema";
import type { Address } from "./address.schema";

/** An `optionalAddressField`'s value, or `null` when it is empty or Staff left it incomplete. */
export function storedAddress(
  stored: Customer["shippingAddress"]
): Address | null {
  return (
    addressSchema.safeParse({
      name: stored?.name ?? "",
      line1: stored?.line1 ?? "",
      line2: stored?.line2 ?? "",
      postalCode: stored?.postalCode ?? "",
      city: stored?.city ?? "",
      region: stored?.region ?? "",
      country: stored?.country ?? "",
    }).data ?? null
  );
}
