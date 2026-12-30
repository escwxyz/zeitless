import {
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";

import { visitorCountry } from "@/modules/ecommerce/shipping/visitor-country.server";
import { ACCEPT_ALL, REFUSE_ALL } from "@/modules/system/consent/consent";
import {
  readConsent,
  rememberPreference,
  writeConsent,
} from "@/modules/system/consent/consent.server";
import { openShop, seedSettings } from "@/test/shop";
import type { Shop } from "@/test/shop";

import { chosenCurrency, visitorCurrency } from "./visitor-currency.server";

const { cloudflare, cookies, headers, lifetimes } = vi.hoisted(() => ({
  cloudflare: new Map<string, string>(),
  cookies: new Map<string, string>(),
  headers: new Map<string, string>(),
  lifetimes: new Map<string, number | undefined>(),
}));

vi.mock(import("@tanstack/react-start/server"), () => ({
  getCookie: (name: string) => cookies.get(name),
  getRequest: () =>
    new Request("https://shop.test", {
      cf: { country: cloudflare.get("country") },
    }),
  getRequestHeader: (name: string) => headers.get(name),
  setCookie: (
    name: string,
    value: string,
    options?: { maxAge?: number | undefined }
  ) => {
    cookies.set(name, value);
    lifetimes.set(name, options?.maxAge);
  },
}));

const A_YEAR = 60 * 60 * 24 * 365;

const forgetVisitor = () => {
  cloudflare.clear();
  cookies.clear();
  headers.clear();
  lifetimes.clear();
};

describe("A visitor's destination and currency", () => {
  let shop: Shop;

  const currency = async () => {
    const visitor = await visitorCurrency(shop.payload);

    return visitor.currency;
  };

  beforeAll(async () => {
    shop = await openShop();
    await seedSettings(shop.payload);
  });

  beforeEach(forgetVisitor);

  it("starts from the country of their connection, not their browser's language", async () => {
    cloudflare.set("country", "GB");
    headers.set("accept-language", "en-US,en;q=0.9");

    expect(visitorCountry()).toBe("GB");
    await expect(currency()).resolves.toBe("GBP");
  });

  it("uses the browser's region while the country is unknown", async () => {
    // What Cloudflare reports for Tor
    cloudflare.set("country", "T1");
    headers.set("accept-language", "en-US,en;q=0.9");

    expect(visitorCountry()).toBeNull();
    await expect(currency()).resolves.toBe("USD");
  });

  it("falls back to the Base Currency without an Exchange Rate", async () => {
    cloudflare.set("country", "SE");

    await expect(currency()).resolves.toBe("EUR");
  });

  it("lets the visitor's own choice win", async () => {
    cloudflare.set("country", "GB");
    cookies.set("country", "FR");
    cookies.set("currency", "USD");

    expect(visitorCountry()).toBe("FR");
    await expect(currency()).resolves.toBe("USD");
  });

  it("follows the country they choose until they choose a currency", async () => {
    cloudflare.set("country", "GB");
    rememberPreference("country", "US", null);

    expect(chosenCurrency()).toBeNull();
    await expect(currency()).resolves.toBe("USD");
  });

  it("keeps the currency they chose when they change country", async () => {
    cloudflare.set("country", "FR");
    rememberPreference("currency", "USD", null);

    expect(visitorCountry()).toBe("FR");

    rememberPreference("country", "GB", null);

    expect(chosenCurrency()).toBe("USD");
    await expect(currency()).resolves.toBe("USD");
  });

  it("follows the country when the chosen currency is no longer offered", async () => {
    cloudflare.set("country", "GB");
    cookies.set("currency", "SEK");

    await expect(currency()).resolves.toBe("GBP");
  });
});

describe("Remembering preferences", () => {
  beforeEach(forgetVisitor);

  it("keeps them only until the browser closes without functional consent", () => {
    rememberPreference("country", "FR", null);

    expect(lifetimes.get("country")).toBeUndefined();

    rememberPreference("country", "FR", REFUSE_ALL);

    expect(lifetimes.get("country")).toBeUndefined();
  });

  it("keeps ones already set for a year once functional cookies are allowed", () => {
    rememberPreference("currency", "USD", null);
    writeConsent(ACCEPT_ALL);

    expect(readConsent()).toStrictEqual(ACCEPT_ALL);
    expect(cookies.get("currency")).toBe("USD");
    expect(lifetimes.get("currency")).toBe(A_YEAR);
    // Never chosen, so not stored
    expect(cookies.get("country")).toBeUndefined();
  });

  it("shortens ones already set once functional cookies are refused", () => {
    rememberPreference("currency", "USD", ACCEPT_ALL);
    writeConsent(REFUSE_ALL);

    expect(readConsent()).toStrictEqual(REFUSE_ALL);
    expect(cookies.get("currency")).toBe("USD");
    expect(lifetimes.get("currency")).toBeUndefined();
  });
});
