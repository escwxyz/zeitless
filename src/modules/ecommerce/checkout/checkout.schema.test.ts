import { describe, expect, it } from "vite-plus/test";

import { blankAddress } from "@/modules/ecommerce/shipping/address.schema";

import { deliverySchema } from "./checkout.schema";

const delivery = {
  email: "jo@example.com",
  shippingAddress: {
    ...blankAddress("IE"),
    name: "Jo",
    line1: "1 Main St",
    city: "Dublin",
  },
  invoiceAddress: null,
};

describe("Delivery details", () => {
  it("needs no invoice address when it is the shipping address", () => {
    expect(deliverySchema.safeParse(delivery).success).toBeTruthy();
  });

  it("checks an invoice address of its own", () => {
    const { error } = deliverySchema.safeParse({
      ...delivery,
      invoiceAddress: blankAddress("FR"),
    });

    expect(error?.issues.map(({ path }) => path.join("."))).toStrictEqual([
      "invoiceAddress.name",
      "invoiceAddress.line1",
      "invoiceAddress.city",
      "invoiceAddress.postalCode",
    ]);
  });
});
