import { getPayload } from "payload";
import type { BasePayload } from "payload";
import { beforeAll, describe, expect, it } from "vite-plus/test";

import config from "@/payload.config";
import { shipTo } from "@/test/shop";

import {
  accountAddresses,
  saveAccountAddress,
} from "./account-addresses.server";

let payload: BasePayload;

const openAccount = async () =>
  await payload.create({
    collection: "customers",
    data: {
      email: `${crypto.randomUUID()}@example.com`,
      emailVerified: true,
    },
    overrideAccess: true,
  });

describe("An Account's addresses", () => {
  beforeAll(async () => {
    payload = await getPayload({ config });
  });

  it("are empty until saved, and each is saved on its own", async () => {
    const { id } = await openAccount();

    await expect(accountAddresses(payload, id)).resolves.toStrictEqual({
      shippingAddress: null,
      invoiceAddress: null,
    });

    await saveAccountAddress(payload, id, "shippingAddress", {
      ...shipTo("DE"),
      line2: "2nd floor",
    });
    await saveAccountAddress(payload, id, "invoiceAddress", shipTo("FR"));

    await expect(accountAddresses(payload, id)).resolves.toMatchObject({
      shippingAddress: { line2: "2nd floor", country: "DE" },
      invoiceAddress: { country: "FR" },
    });
  });

  it("leave nothing behind of the one they replace or remove", async () => {
    const { id } = await openAccount();

    await saveAccountAddress(payload, id, "shippingAddress", {
      ...shipTo("DE"),
      line2: "2nd floor",
    });
    await saveAccountAddress(payload, id, "shippingAddress", shipTo("DE"));

    const replaced = await accountAddresses(payload, id);

    expect(replaced.shippingAddress?.line2).toBeUndefined();

    await saveAccountAddress(payload, id, "shippingAddress", null);

    await expect(accountAddresses(payload, id)).resolves.toMatchObject({
      shippingAddress: null,
    });
  });

  it("don't count while Staff left one incomplete", async () => {
    const { id } = await openAccount();

    await payload.update({
      collection: "customers",
      id,
      data: { shippingAddress: { name: "Jo", country: "DE" } },
      overrideAccess: true,
    });

    await expect(accountAddresses(payload, id)).resolves.toMatchObject({
      shippingAddress: null,
    });
  });
});
