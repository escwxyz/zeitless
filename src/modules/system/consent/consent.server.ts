import { getCookie, setCookie } from "@tanstack/react-start/server";

import { parseConsent, serializeConsent } from "./consent";
import type { Consent } from "./consent";

const CONSENT_COOKIE = "cookie-consent";

// Cookies that remember a preference, which functional consent covers
const PREFERENCE_COOKIES = ["country", "currency"] as const;

const A_YEAR = 60 * 60 * 24 * 365;

const HALF_A_YEAR = 60 * 60 * 24 * 182;

/** The visitor's choice, or null when they still have to be asked. */
export function readConsent(): Consent | null {
  return parseConsent(getCookie(CONSENT_COOKIE));
}

/** Remembers a preference for a year with functional consent, else until the browser closes. */
export function rememberPreference(
  name: (typeof PREFERENCE_COOKIES)[number],
  value: string,
  consent: Consent | null
) {
  setCookie(name, value, {
    path: "/",
    maxAge: consent?.functional === true ? A_YEAR : undefined,
    sameSite: "lax",
    secure: true,
  });
}

/**
 * Remembers the choice for half a year, after which the visitor is asked again. Preferences set
 * before it are kept for as long as it now allows.
 */
export function writeConsent(consent: Consent) {
  setCookie(CONSENT_COOKIE, serializeConsent(consent), {
    path: "/",
    maxAge: HALF_A_YEAR,
    sameSite: "lax",
    secure: true,
    httpOnly: true,
  });

  for (const name of PREFERENCE_COOKIES) {
    const value = getCookie(name);

    if (value !== undefined) {
      rememberPreference(name, value, consent);
    }
  }
}
