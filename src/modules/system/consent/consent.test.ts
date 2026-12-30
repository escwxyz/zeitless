import { describe, expect, it } from "vite-plus/test";

import {
  ACCEPT_ALL,
  CONSENT_VERSION,
  parseConsent,
  REFUSE_ALL,
  serializeConsent,
} from "./consent";

describe("Cookie consent", () => {
  it.each([
    ACCEPT_ALL,
    REFUSE_ALL,
    { functional: true, analytics: false, marketing: false },
    { functional: false, analytics: true, marketing: true },
  ])("reads back the choice it stored: %o", (choice) => {
    expect(parseConsent(serializeConsent(choice))).toStrictEqual(choice);
  });

  it("asks a visitor without a readable choice", () => {
    expect(parseConsent(undefined)).toBeNull();
    expect(parseConsent("")).toBeNull();
    expect(parseConsent("true")).toBeNull();
  });

  it("asks again once the categories cover something new", () => {
    expect(
      parseConsent(`${CONSENT_VERSION - 1}:functional.analytics.marketing`)
    ).toBeNull();
  });

  it("grants nothing it doesn't recognise", () => {
    expect(parseConsent(`${CONSENT_VERSION}:everything`)).toStrictEqual(
      REFUSE_ALL
    );
  });
});
