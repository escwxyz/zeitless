import { describe, expect, it } from "vite-plus/test";

import { addressSchema } from "./address.schema";

const address = {
  name: " Jo ",
  line1: "1 Main St",
  line2: "",
  postalCode: "",
  city: "Dublin",
  region: "",
  country: "IE",
};

const problems = (input: typeof address) =>
  addressSchema.safeParse(input).error?.issues.map(({ path }) => path[0]);

describe("Addresses", () => {
  it("trims text and leaves out what is empty", () => {
    expect(addressSchema.parse(address)).toStrictEqual({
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
    expect(problems({ ...address, country: "DE" })).toStrictEqual([
      "postalCode",
    ]);
    expect(problems({ ...address, country: "US" })).toStrictEqual([
      "postalCode",
      "region",
    ]);
  });

  it("refuses blank text and an unknown country", () => {
    expect(problems({ ...address, name: "  ", country: "XX" })).toStrictEqual([
      "name",
      "country",
    ]);
  });
});
