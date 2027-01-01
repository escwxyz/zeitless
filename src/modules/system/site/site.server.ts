import type { BasePayload } from "payload";

import { pageNotFound } from "@/lib/not-found";
import { asVisitor } from "@/lib/visitor.access";
import { AN_HOUR, keep } from "@/modules/system/kept-data/kept-data.server";

import { LEGAL_PAGES } from "./legal-pages";
import type { LegalPageSlug } from "./legal-pages";

/** The shop's name alone, for emails. */
export async function siteName(payload: BasePayload): Promise<string> {
  const { name } = await payload.findGlobal({
    slug: "site-settings",
    select: { name: true },
    ...asVisitor,
  });

  return name;
}

/** A Legal Page that was never saved has no date. */
const isWritten = (updatedAt: string | null | undefined): updatedAt is string =>
  updatedAt !== null && updatedAt !== undefined;

/** The Legal Pages that have been written. */
export async function writtenLegalPages(payload: BasePayload) {
  const pages = await Promise.all(
    LEGAL_PAGES.map(async ({ slug }) => {
      const { title, updatedAt } = await payload.findGlobal({
        slug,
        select: { title: true, updatedAt: true },
        ...asVisitor,
      });

      return { slug, title, updatedAt };
    })
  );

  return pages.flatMap(({ slug, title, updatedAt }) =>
    isWritten(updatedAt) ? [{ slug, title }] : []
  );
}

const keptSettings = keep(
  { of: ["site-settings"], atMost: AN_HOUR },
  async (payload) =>
    await payload.findGlobal({ slug: "site-settings", ...asVisitor })
);

const keptLegalLinks = keep(
  { of: ["legal-pages"], atMost: AN_HOUR },
  writtenLegalPages
);

/** What every storefront page says about the shop, and the Legal Pages it links to. */
export async function readSite(payload: BasePayload) {
  const [settings, legalPages] = await Promise.all([
    keptSettings(payload),
    keptLegalLinks(payload),
  ]);

  const { name, tagline, description, footerText, contactEmail } = settings;

  return {
    name,
    tagline,
    description,
    footerText,
    contactEmail: contactEmail ?? null,
    legalPages,
  };
}

/** One Legal Page, or a 404 while it hasn't been written. */
export const readLegalPage = keep(
  { of: ["legal-pages"], atMost: AN_HOUR, entries: LEGAL_PAGES.length },
  async (payload, slug: LegalPageSlug) => {
    const { title, content, updatedAt } = await payload.findGlobal({
      slug,
      depth: 0,
      ...asVisitor,
    });

    if (!isWritten(updatedAt)) {
      pageNotFound();
    }

    return { title, content, updatedAt };
  }
);
