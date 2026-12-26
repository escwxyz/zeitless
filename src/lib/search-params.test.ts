import { describe, expect, it } from "vite-plus/test";

import { catalogueFilters } from "@/modules/ecommerce/catalogue/catalogue.schema";

import { flagParam, pageParam } from "./search-params";

describe("Search params", () => {
  it("reads the strings of a URL, and values parsed already", () => {
    expect(pageParam.parse("2")).toBe(2);
    expect(pageParam.parse(2)).toBe(2);
    expect(flagParam.parse("true")).toBeTruthy();
    expect(flagParam.parse(true)).toBeTruthy();
    expect(flagParam.parse("false")).toBeFalsy();
  });

  it.each(["0", "-1", "1.5", "two", ["1", "2"], null])(
    "drops %j as a page",
    (page) => {
      expect(pageParam.parse(page)).toBeUndefined();
    }
  );

  it("drops a flag that makes no sense", () => {
    expect(flagParam.parse("maybe")).toBeUndefined();
  });

  it("opens later pages of the catalogue from their URL", () => {
    expect(catalogueFilters.parse({ page: "2", fit: "unisex" })).toMatchObject({
      page: 2,
      fit: "unisex",
    });
  });
});
