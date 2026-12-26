import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { articleSearch, journalSearch } from "./articles.schema";

export const getJournal = createServerFn({ method: "GET" })
  .validator(journalSearch)
  .handler(async ({ data }) => {
    const { visitorJournal } = await import("./visitor-journal.server");

    const journal = await visitorJournal();

    return await journal.browse(data);
  });

// The content is JSON from the database, but Payload types a link's own fields as `unknown`, which
// TanStack can't tell is serializable
export const getArticle = createServerFn({
  method: "GET",
  strict: { output: false },
})
  .validator(articleSearch.extend({ slug: z.string() }))
  .handler(async ({ data }) => {
    const { absoluteUrl, isStaffRequest, visitorJournal } =
      await import("./visitor-journal.server");

    const preview = data.preview === true && (await isStaffRequest());
    const journal = await visitorJournal();
    const found = await journal.article(data.slug, { preview });

    return {
      ...found,
      preview,
      url: absoluteUrl(`/journal/${found.article.slug}`),
      shareImage:
        found.article.cover === null
          ? null
          : absoluteUrl(found.article.cover.url),
    };
  });
