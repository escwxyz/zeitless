import { describe, expect, it } from "vite-plus/test";

import { missingFrom } from "./cart";

describe("a stored Cart", () => {
  it("finds the Pieces the shop no longer shows, and only those", () => {
    const found = [{ id: "available" }, { id: "sold" }];

    expect(missingFrom(["available", "draft", "sold"], found)).toStrictEqual([
      "draft",
    ]);
    expect(missingFrom(["available"], found)).toStrictEqual([]);
  });
});
