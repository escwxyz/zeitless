import { describe, expect, it } from "vite-plus/test";

import { splitText } from "./passages";

const heading = (text: string) => ({ text, isHeading: true });
const paragraph = (text: string) => ({ text, isHeading: false });

describe(splitText, () => {
  it("keeps a short text whole, under its title", () => {
    expect(
      splitText("Caring for Wool", [
        paragraph("Wash it cold."),
        heading("Drying"),
        paragraph("Dry it flat."),
      ])
    ).toStrictEqual(["Caring for Wool\nWash it cold.\nDrying\nDry it flat."]);
  });

  it("starts a new passage with each longer section, naming its heading", () => {
    const long = "a".repeat(700);

    expect(
      splitText("Terms", [
        heading("Payment"),
        paragraph(long),
        heading("Delivery"),
        paragraph(long),
        paragraph(long),
      ])
    ).toStrictEqual([
      `Terms\nPayment\n${long}`,
      `Terms\nDelivery\n${long}`,
      `Terms\nDelivery\n${long}`,
    ]);
  });

  it("cuts a very long paragraph between sentences", () => {
    const sentence = `${"b".repeat(499)}.`;

    const passages = splitText("Notes", [
      paragraph([sentence, sentence, sentence].join(" ")),
    ]);

    expect(passages).toStrictEqual([
      `Notes\n${sentence} ${sentence}`,
      `Notes\n${sentence}`,
    ]);
  });

  it("has nothing to find in a text without content", () => {
    expect(splitText("Empty", [heading("Only a heading")])).toStrictEqual([]);
  });
});
