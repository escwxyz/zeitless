import { buildEditorState } from "@payloadcms/richtext-lexical";
import type { Payload } from "payload";

import { LEGAL_PAGES } from "@/modules/system/site/legal-pages";
import type { Imprint } from "@/payload-types";

/** Local preview only. Never replace a page an admin has saved. */
export async function seedLegalPages(payload: Payload) {
  await Promise.all(
    LEGAL_PAGES.map(async ({ slug, title }) => {
      const page = await payload.findGlobal({ slug, depth: 0 });

      if (page.updatedAt !== null && page.updatedAt !== undefined) {
        return;
      }

      await payload.updateGlobal({
        overrideAccess: true,
        slug,
        data: {
          title,
          content: buildEditorState<Imprint["content"]>({
            text: `Local preview only. Add the approved ${title} text in the Legal section of the admin before publishing.`,
          }),
        },
      });
    })
  );
}
