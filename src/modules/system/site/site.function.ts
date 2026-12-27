import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { pageNotFound } from "@/lib/not-found";

// The content is JSON from the database, but Payload types a link's own fields as `unknown`, which
// TanStack can't tell is serializable
export const getLegalPage = createServerFn({
  method: "GET",
  strict: { output: false },
})
  .validator(z.object({ slug: z.string() }))
  .handler(async ({ data }) => {
    const [{ shopPayload }, { legalPageSlug }, site] = await Promise.all([
      import("@/lib/payload.server"),
      import("./site.schema"),
      import("./site.server"),
    ]);

    const { data: slug } = legalPageSlug.safeParse(data.slug);

    if (slug === undefined) {
      pageNotFound();
    }

    return await site.readLegalPage(await shopPayload(), slug);
  });
