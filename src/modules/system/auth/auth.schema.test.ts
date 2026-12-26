import { describe, expect, it } from "vite-plus/test";

import { redirectSearchSchema } from "./auth.schema";

describe("redirect after signing in", () => {
  it.each(["/account", "/pieces/shell?from=/cart#top"])(
    "keeps the path %s",
    (redirect) => {
      expect(redirectSearchSchema.parse({ redirect })).toStrictEqual({
        redirect,
      });
    }
  );

  it.each([
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "account",
  ])("drops %j, which leaves the site", (redirect) => {
    expect(redirectSearchSchema.parse({ redirect }).redirect).toBeUndefined();
  });
});
