import { describe, expect, it } from "vite-plus/test";

import { staffMoveError } from "./piece-state";

describe(staffMoveError, () => {
  it("lets Staff publish a Draft Piece outside any Drop", () => {
    expect(
      staffMoveError({
        from: "draft",
        to: "available",
        inUnreleasedDrop: false,
      })
    ).toBeNull();
  });

  it("lets Staff schedule a Draft Piece in an upcoming Drop", () => {
    expect(
      staffMoveError({ from: "draft", to: "scheduled", inUnreleasedDrop: true })
    ).toBeNull();
  });

  it("refuses to schedule a Piece that is not in an upcoming Drop", () => {
    expect(
      staffMoveError({
        from: "draft",
        to: "scheduled",
        inUnreleasedDrop: false,
      })
    ).toMatch(/upcoming|not been released/u);
  });

  it("refuses to publish a Piece straight away while it is in an upcoming Drop", () => {
    expect(
      staffMoveError({ from: "draft", to: "available", inUnreleasedDrop: true })
    ).toMatch(/upcoming Drop/u);
  });

  it("refuses to keep a Piece Scheduled once it leaves its Drop", () => {
    expect(
      staffMoveError({
        from: "scheduled",
        to: "scheduled",
        inUnreleasedDrop: false,
      })
    ).not.toBeNull();
  });

  it("lets Staff retire an Available Piece and put it back on sale", () => {
    expect(
      staffMoveError({
        from: "available",
        to: "retired",
        inUnreleasedDrop: false,
      })
    ).toBeNull();
    expect(
      staffMoveError({
        from: "retired",
        to: "available",
        inUnreleasedDrop: false,
      })
    ).toBeNull();
  });

  it.each([
    ["available", "held"],
    ["available", "sold"],
    ["held", "available"],
    ["held", "sold"],
    ["sold", "available"],
    ["sold", "retired"],
    ["scheduled", "available"],
  ] as const)("leaves %s → %s to the commerce module", (from, to) => {
    expect(staffMoveError({ from, to, inUnreleasedDrop: false })).toMatch(
      /by hand/u
    );
  });

  it("allows saving a Piece without changing its state", () => {
    expect(
      staffMoveError({ from: "sold", to: "sold", inUnreleasedDrop: false })
    ).toBeNull();
  });
});
