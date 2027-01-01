import { posthog } from "posthog-js";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";

import {
  capture,
  captureOnce,
  noteSignIn,
  startAnalytics,
  stopAnalytics,
} from "./analytics";

const PROJECT = { token: "phc_test", host: "https://t.shop.test" };

const refuse = () => {
  throw new DOMException("Denied", "SecurityError");
};

describe("The shop's own events", () => {
  const send = vi.spyOn(posthog, "capture");
  const identify = vi.spyOn(posthog, "identify");
  const optOut = vi.spyOn(posthog, "opt_out_capturing");
  const captured = () => send.mock.calls.map(([event]) => event);

  beforeEach(() => {
    const stored = new Map<string, string>();

    // The Worker that runs the tests has no session storage
    vi.stubGlobal("sessionStorage", {
      getItem: (key: string) => stored.get(key) ?? null,
      removeItem: (key: string) => stored.delete(key),
      setItem: (key: string, value: string) => stored.set(key, value),
    });

    // Nothing may reach PostHog
    vi.spyOn(posthog, "init").mockReturnValue(posthog);
    vi.spyOn(posthog, "has_opted_out_capturing").mockReturnValue(false);
    vi.spyOn(posthog, "_isIdentified").mockReturnValue(false);
    optOut.mockReset().mockReturnValue();
    vi.spyOn(posthog, "set_config").mockReturnValue();
    send.mockReset().mockReturnValue(undefined);
    identify.mockReset().mockReturnValue();
  });

  afterEach(() => {
    stopAnalytics();
    vi.unstubAllGlobals();
  });

  it("are dropped without consent, also once it is given", async () => {
    capture("newsletter:sign_up_submit", {});
    await startAnalytics(PROJECT, null);

    expect(captured()).toStrictEqual([]);
  });

  it("wait for PostHog to load, and for the Customer to be known", async () => {
    const started = startAnalytics(PROJECT, { id: "customer", isNew: false });
    capture("newsletter:sign_up_submit", {});

    expect(captured()).toStrictEqual([]);

    await started;

    expect(captured()).toStrictEqual(["newsletter:sign_up_submit"]);
    expect(identify.mock.invocationCallOrder[0]).toBeLessThan(
      send.mock.invocationCallOrder[0] ?? 0
    );
  });

  it("are dropped when consent is withdrawn while PostHog loads", async () => {
    const started = startAnalytics(PROJECT, null);
    capture("newsletter:sign_up_submit", {});
    stopAnalytics();
    await started;

    expect(captured()).toStrictEqual([]);
  });

  it("stop when consent is withdrawn", async () => {
    await startAnalytics(PROJECT, null);
    stopAnalytics();
    capture("newsletter:sign_up_submit", {});

    expect(captured()).toStrictEqual([]);
  });

  it("count an Order once, however often its page is loaded", async () => {
    const total = { piece_count: 1, order_total: 90, currency: "EUR" } as const;

    await startAnalytics(PROJECT, null);
    captureOnce("Z-1", "checkout:order_create", total);
    captureOnce("Z-1", "checkout:order_create", total);
    captureOnce("Z-2", "checkout:order_create", total);
    captureOnce("Z-1", "checkout:order_create", total);

    expect(captured()).toHaveLength(2);
  });

  it("go on without session storage, which a browser can refuse", async () => {
    vi.stubGlobal("sessionStorage", {
      getItem: refuse,
      removeItem: refuse,
      setItem: refuse,
    });

    await startAnalytics(PROJECT, null);
    noteSignIn("google");
    captureOnce("3", "checkout:payment_cancel", {});
    await startAnalytics(PROJECT, { id: "customer", isNew: false });

    expect(captured()).toStrictEqual(["checkout:payment_cancel"]);
    expect(stopAnalytics).not.toThrow();
    expect(optOut).toHaveBeenCalledWith();
  });

  it("report a sign-in once the Customer is signed in", async () => {
    await startAnalytics(PROJECT, null);
    noteSignIn("google");

    expect(captured()).toStrictEqual([]);

    await startAnalytics(PROJECT, { id: "customer", isNew: true });
    await startAnalytics(PROJECT, { id: "customer", isNew: true });

    expect(send.mock.calls).toStrictEqual([
      ["account:sign_in", { sign_in_method: "google", is_new_account: true }],
    ]);
  });
});
