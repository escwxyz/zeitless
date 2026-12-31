import { describe, expect, it } from "vite-plus/test";

import { claimAlert } from "./alerts";
import type { InboxAlert } from "./inbox.schema";

const alertFrom = (conversationId: string): InboxAlert => ({
  conversationId,
  reason: "message",
  staffId: null,
});

describe(claimAlert, () => {
  it("lets one page tell Staff of each alert, also when two come at once", () => {
    const first = claimAlert(null, alertFrom("a"), 1000);
    const second = claimAlert(first, alertFrom("b"), 1010);

    expect(second).not.toBeNull();
    // Another page hears of the same two a little later
    expect(claimAlert(second, alertFrom("a"), 1200)).toBeNull();
    expect(claimAlert(second, alertFrom("b"), 1200)).toBeNull();
  });

  it("lets Staff be told again later, and forgets what is over", () => {
    const first = claimAlert(null, alertFrom("a"), 1000);

    expect(claimAlert(first, alertFrom("a"), 5000)).toBe(
      JSON.stringify({ "a message": 5000 })
    );
  });
});
