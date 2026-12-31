import { describe, expect, it } from "vite-plus/test";

import { withKnownLinks } from "./known-links";

async function* written(deltas: string[]) {
  await Promise.resolve();
  yield* deltas;
}

/** What visitors get of an answer when the Assistant only knows the page of one Piece. */
async function shown(...deltas: string[]) {
  const parts: string[] = [];

  for await (const part of withKnownLinks(
    written(deltas),
    (path) => path === "/pieces/coat"
  )) {
    parts.push(part);
  }

  return parts;
}

describe("Links in an answer", () => {
  it("come in one piece", async () => {
    await expect(
      shown("See the [Wool", " coat](/pie", "ces/coat) now", ".")
    ).resolves.toStrictEqual([
      "See the ",
      "[Wool coat](/pieces/coat) now",
      ".",
    ]);
  });

  it.each(["/returns", "https://example.com", "/pieces/coat-2"])(
    "are only words when they lead somewhere made up: %s",
    async (path) => {
      await expect(shown(`See [this](${path}).`)).resolves.toStrictEqual([
        "See this.",
      ]);
    }
  );

  it("don't hold back what isn't a link", async () => {
    await expect(shown("A [note", "] here", " [and")).resolves.toStrictEqual([
      "A ",
      "[note] here",
      " ",
      "[and",
    ]);
  });

  it("never pass for a message from Staff", async () => {
    await expect(shown("[Sta", "ff] 50% off")).resolves.toStrictEqual([
      " 50% off",
    ]);
  });
});
