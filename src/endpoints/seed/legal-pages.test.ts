import { buildEditorState } from "@payloadcms/richtext-lexical";
import { getPayload } from "payload";
import { describe, expect, it } from "vite-plus/test";

import { LEGAL_PAGES } from "@/modules/system/site/legal-pages";
import { readLegalPage, readSite } from "@/modules/system/site/site.server";
import type { Imprint } from "@/payload-types";
import config from "@/payload.config";

import { seedLegalPages } from "./legal-pages";

describe("Local Legal Pages", () => {
  it("previews all four footer links without replacing saved pages", async () => {
    const payload = await getPayload({ config });

    const content = buildEditorState<Imprint["content"]>({
      text: "Saved by an admin",
    });

    await payload.updateGlobal({
      slug: "imprint",
      overrideAccess: true,
      data: { title: "Impressum", content },
    });
    await seedLegalPages(payload);
    const site = await readSite(payload);

    expect(site.legalPages).toStrictEqual([
      { slug: "imprint", title: "Impressum" },
      ...LEGAL_PAGES.slice(1),
    ]);
    await expect(readLegalPage(payload, "imprint")).resolves.toMatchObject({
      content,
    });
    await expect(readLegalPage(payload, "terms")).resolves.toMatchObject({
      title: "Terms & Conditions",
    });
  });
});
