import { describe, expect, it, vi } from "vite-plus/test";

import { coalesce } from "./coalesce";

describe("Coalesced work", () => {
  it("runs again after work that had nothing to wait for", async () => {
    const work = vi.fn<() => Promise<void>>(async () => {
      await Promise.resolve();
    });

    const request = coalesce(work);

    await request();
    await request();

    expect(work).toHaveBeenCalledTimes(2);
  });

  it("runs once more for all calls made meanwhile, never twice at once", async () => {
    let value = 0;
    let running = 0;
    const seen: number[] = [];

    const request = coalesce(async () => {
      running += 1;

      expect(running).toBe(1);

      seen.push(value);
      await scheduler.wait(5);
      running -= 1;
    });

    const first = request();
    await scheduler.wait(1);
    value = 1;
    const second = request();
    value = 2;
    await Promise.all([first, second, request()]);

    expect(seen).toStrictEqual([0, 2]);
  });

  it("goes on after work that failed", async () => {
    const work = vi
      .fn<() => Promise<void>>()
      .mockRejectedValueOnce(new Error("Out of order"))
      .mockResolvedValue();

    const request = coalesce(work);

    await expect(request()).rejects.toThrow("Out of order");
    await expect(request()).resolves.toBeUndefined();
  });
});
