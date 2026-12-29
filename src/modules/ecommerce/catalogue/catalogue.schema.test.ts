import {
  payloadParseSearch,
  payloadStringifySearch,
} from "@payloadcms/tanstack-start/shared";
import { describe, expect, it } from "vite-plus/test";

import { brandSlugs, catalogueFilters, toggleBrand } from "./catalogue.schema";

describe("Brand filters", () => {
  it("normalizes a selection and round-trips it through the storefront router", () => {
    const filters = catalogueFilters.parse(
      payloadParseSearch("?brand=beta,,alpha,%20beta%20&size=M")
    );

    expect(filters).toStrictEqual({ brand: "alpha,beta", size: "M" });

    const search = payloadStringifySearch(filters);

    expect(catalogueFilters.parse(payloadParseSearch(search))).toStrictEqual(
      filters
    );
    expect(brandSlugs(filters.brand)).toStrictEqual(["alpha", "beta"]);
  });

  it("keeps single-brand URLs and omits empty selections", () => {
    expect(catalogueFilters.parse({ brand: "alpha" }).brand).toBe("alpha");
    expect(catalogueFilters.parse({ brand: " , " }).brand).toBeUndefined();
    expect(brandSlugs()).toStrictEqual([]);
  });

  it("adds and removes Brands independently in a stable order", () => {
    expect(toggleBrand(undefined, "beta")).toBe("beta");
    expect(toggleBrand("beta", "alpha")).toBe("alpha,beta");
    expect(toggleBrand("alpha,beta", "beta")).toBe("alpha");
    expect(toggleBrand("alpha", "alpha")).toBeUndefined();
  });
});
