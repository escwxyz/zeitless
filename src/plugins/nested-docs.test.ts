import { getPayload } from "payload";
import type { Payload } from "payload";
import { beforeAll, describe, expect, it } from "vite-plus/test";

import config from "@/payload.config";

import { configNestedDocsPlugin } from "./nested-docs";

const asStaff = { overrideAccess: true } as const;

let payload: Payload;

describe(configNestedDocsPlugin, () => {
  beforeAll(async () => {
    payload = await getPayload({ config });
  });

  it.each([
    ["categories", "/shop?category=rain-coats"],
    ["article-categories", "/journal?category=rain-coats"],
  ] as const)(
    "links %s created without a slug by the one generated from their name",
    async (collection, url) => {
      const { id } = await payload.create({
        collection,
        data: { name: "Rain Coats" },
        // Only for its type, which lets the slug be left out: these collections have no drafts
        draft: true,
        ...asStaff,
      });

      const saved = await payload.findByID({ collection, id, ...asStaff });

      expect(saved.slug).toBe("rain-coats");
      expect(saved.breadcrumbs).toMatchObject([{ label: "Rain Coats", url }]);
    }
  );
});
