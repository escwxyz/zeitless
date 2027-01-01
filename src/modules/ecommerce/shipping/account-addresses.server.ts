import type { BasePayload } from "payload";

import type { Address, AddressKind } from "./address.schema";
import { storedAddress } from "./stored-address";

/** The addresses an Account keeps. The caller has checked who is signed in. */
export async function accountAddresses(
  payload: BasePayload,
  accountId: string
): Promise<Record<AddressKind, Address | null>> {
  const customer = await payload.findByID({
    collection: "customers",
    id: accountId,
    depth: 0,
    select: { shippingAddress: true, invoiceAddress: true },
    overrideAccess: true,
  });

  return {
    shippingAddress: storedAddress(customer.shippingAddress),
    invoiceAddress: storedAddress(customer.invoiceAddress),
  };
}

/** Replaces one of an Account's addresses, or empties it. */
export async function saveAccountAddress(
  payload: BasePayload,
  accountId: string,
  kind: AddressKind,
  address: Address | null
): Promise<void> {
  await payload.update({
    collection: "customers",
    id: accountId,
    depth: 0,
    data: {
      [kind]: {
        name: address?.name ?? null,
        line1: address?.line1 ?? null,
        line2: address?.line2 ?? null,
        postalCode: address?.postalCode ?? null,
        city: address?.city ?? null,
        region: address?.region ?? null,
        country: address?.country ?? null,
      },
    },
    overrideAccess: true,
  });
}
