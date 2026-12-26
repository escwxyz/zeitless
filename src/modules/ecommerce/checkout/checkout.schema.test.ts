import { describe, expect, it } from "vite-plus/test";

import { deliverySchema } from "./checkout.schema";

const delivery = {
  email: "jo@example.com",
  name: " Jo ",
  line1: "1 Main St",
  line2: "",
  postalCode: "",
  city: "Dublin",
  region: "",
  country: "IE",
};

const problems = (input: typeof delivery) =>
  deliverySchema.safeParse(input).error?.issues.map(({ path }) => path[0]);

describe("Delivery details", () => {
  it("trims text and leaves out what is empty", () => {
    expect(deliverySchema.parse(delivery)).toStrictEqual({
      email: "jo@example.com",
      name: "Jo",
      line1: "1 Main St",
      line2: undefined,
      postalCode: undefined,
      city: "Dublin",
      region: undefined,
      country: "IE",
    });
  });

  it("asks for a postal code and region only where addresses need them", () => {
    expect(problems({ ...delivery, country: "DE" })).toStrictEqual([
      "postalCode",
    ]);
    expect(problems({ ...delivery, country: "US" })).toStrictEqual([
      "postalCode",
      "region",
    ]);
  });

  it("refuses blank text and an unknown country", () => {
    expect(problems({ ...delivery, name: "  ", country: "XX" })).toStrictEqual([
      "name",
      "country",
    ]);
  });
});
