import { describe, expect, it } from "vite-plus/test";

import { messageParts } from "./message-links";

describe("Links in a message", () => {
  it("lead to pages of the shop, with the words around them", () => {
    expect(
      messageParts(
        "See [Wool coat](/pieces/wool-coat) or [Terms](/legal/terms)."
      )
    ).toStrictEqual([
      { text: "See ", path: null },
      { text: "Wool coat", path: "/pieces/wool-coat" },
      { text: " or ", path: null },
      { text: "Terms", path: "/legal/terms" },
      { text: ".", path: null },
    ]);
  });

  it.each([
    "[a](https://example.com)",
    "[a](//example.com)",
    "[a](javascript:alert(1))",
  ])("never lead anywhere else: %s", (text) => {
    expect(messageParts(text)).toStrictEqual([{ text, path: null }]);
  });
});
