import {
  BoldFeature,
  FixedToolbarFeature,
  HeadingFeature,
  HorizontalRuleFeature,
  InlineToolbarFeature,
  ItalicFeature,
  lexicalEditor,
  LinkFeature,
  OrderedListFeature,
  ParagraphFeature,
  UnorderedListFeature,
} from "@payloadcms/richtext-lexical";
import type { GlobalConfig } from "payload";

import { anyone, isAdmin } from "@/modules/system/auth/auth.access";

import { LEGAL_PAGES } from "./legal-pages";

// Texts the law asks the shop to publish. Each is a global, because there is exactly one of it.
// The content is required, so a page that was ever saved has something to show.
export const LegalPages = LEGAL_PAGES.map(({ slug, title }): GlobalConfig => ({
  slug,
  label: title,
  admin: {
    group: "Legal",
    description: `Customers see this at /legal/${slug}, and the footer links to it, once it is saved.`,
  },
  access: { read: anyone, update: isAdmin },
  versions: false,
  fields: [
    { name: "title", type: "text", required: true, defaultValue: title },
    {
      name: "content",
      type: "richText",
      required: true,
      editor: lexicalEditor({
        features: [
          FixedToolbarFeature(),
          InlineToolbarFeature(),
          ParagraphFeature(),
          // The title is the page's only h1
          HeadingFeature({ enabledHeadingSizes: ["h2", "h3"] }),
          BoldFeature(),
          ItalicFeature(),
          UnorderedListFeature(),
          OrderedListFeature(),
          HorizontalRuleFeature(),
          // By URL only, which can also be a path such as /legal/terms
          LinkFeature({ enabledCollections: [] }),
        ],
      }),
    },
  ],
}));
