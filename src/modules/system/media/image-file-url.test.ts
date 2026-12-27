import { describe, expect, it } from "vite-plus/test";

import { imageFileUrl } from "./image-file-url";

describe("Image file URLs", () => {
  it("includes the folder the file is stored in", () => {
    expect(
      imageFileUrl({
        filename: "hokita-fork-01.jpeg",
        prefix: "fcd05286-35ca-4d13-b4e5-09562f8ed681",
      })
    ).toBe(
      "https://assets.zeitless.com/fcd05286-35ca-4d13-b4e5-09562f8ed681/hokita-fork-01.jpeg"
    );
  });

  it("escapes names, but not the slashes between folders", () => {
    expect(imageFileUrl({ filename: "fork #1.jpeg", prefix: "a/b" })).toBe(
      "https://assets.zeitless.com/a/b/fork%20%231.jpeg"
    );
  });

  it("serves a file without a folder from the root", () => {
    expect(imageFileUrl({ filename: "fork.jpeg" })).toBe(
      "https://assets.zeitless.com/fork.jpeg"
    );
  });
});
