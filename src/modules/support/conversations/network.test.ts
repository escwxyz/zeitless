import { describe, expect, it } from "vite-plus/test";

import { networkOf } from "./network";

describe("A visitor's internet connection", () => {
  it.each([
    ["203.0.113.7", "203.0.113.7"],
    ["2001:db8:1:2:3:4:5:6", "2001:db8:1:2"],
    ["2001:db8:1:2::6", "2001:db8:1:2"],
    ["2001:db8::6", "2001:db8:0:0"],
    [null, null],
  ])("is known by its address: %s", (address, network) => {
    expect(networkOf(address)).toBe(network);
  });
});
