/** The Legal Pages, in the order the footer lists them. Each slug is a global and a URL. */
export const LEGAL_PAGES = [
  { slug: "imprint", title: "Imprint" },
  { slug: "privacy-policy", title: "Privacy Policy" },
  { slug: "terms", title: "Terms & Conditions" },
  { slug: "withdrawal-policy", title: "Right of Withdrawal" },
] as const;

export type LegalPageSlug = (typeof LEGAL_PAGES)[number]["slug"];
