import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { addressKind, addressSchema } from "./address.schema";

const load = async () => {
  const [{ currentSession }, { shopPayload }, addresses] = await Promise.all([
    import("@/modules/system/auth/session.server"),
    import("@/lib/payload.server"),
    import("./account-addresses.server"),
  ]);

  return { currentSession, shopPayload, ...addresses };
};

/** The signed-in Account's addresses, or `null` when nobody is signed in. */
export const getAccountAddresses = createServerFn({ method: "GET" }).handler(
  async () => {
    const { accountAddresses, currentSession, shopPayload } = await load();
    const session = await currentSession();

    return session === null
      ? null
      : await accountAddresses(await shopPayload(), session.user.id);
  }
);

/** Saves or removes an address. Resolves to an error to show, or `null`. */
export const saveAddress = createServerFn({ method: "POST" })
  .validator(z.object({ kind: addressKind, address: addressSchema.nullable() }))
  .handler(async ({ data: { address, kind } }) => {
    const { currentSession, saveAccountAddress, shopPayload } = await load();
    const session = await currentSession();

    if (session === null) {
      return "You are signed out. Sign in again to save this address.";
    }

    await saveAccountAddress(
      await shopPayload(),
      session.user.id,
      kind,
      address
    );

    return null;
  });
