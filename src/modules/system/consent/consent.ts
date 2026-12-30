import { z } from "zod";

/** What a visitor can agree to or refuse. Cookies the shop can't work without aren't listed. */
export const CONSENT_CATEGORIES = [
  "functional",
  "analytics",
  "marketing",
] as const;

export type ConsentCategory = (typeof CONSENT_CATEGORIES)[number];

export const consentChoice = z.object({
  functional: z.boolean(),
  analytics: z.boolean(),
  marketing: z.boolean(),
});

export type Consent = z.infer<typeof consentChoice>;

export const REFUSE_ALL: Consent = {
  functional: false,
  analytics: false,
  marketing: false,
};

export const ACCEPT_ALL: Consent = {
  functional: true,
  analytics: true,
  marketing: true,
};

/**
 * Raise it when a category starts covering a new service or purpose, so every visitor is asked
 * again: consent only counts for what they were told about.
 */
export const CONSENT_VERSION = 1;

/** The cookie's value, such as `1:functional.analytics`. */
export function serializeConsent(consent: Consent): string {
  const agreed = CONSENT_CATEGORIES.filter((category) => consent[category]);

  return `${CONSENT_VERSION}:${agreed.join(".")}`;
}

/** The visitor's choice, or null when they still have to be asked. */
export function parseConsent(value: string | undefined): Consent | null {
  const [version, agreed] = value?.split(":") ?? [];

  if (version !== String(CONSENT_VERSION) || agreed === undefined) {
    return null;
  }

  const categories = new Set(agreed.split("."));

  return {
    functional: categories.has("functional"),
    analytics: categories.has("analytics"),
    marketing: categories.has("marketing"),
  };
}
