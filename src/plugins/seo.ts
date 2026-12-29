import { seoPlugin } from "@payloadcms/plugin-seo";

import { SEO_COLLECTIONS } from "@/modules/system/site/page-paths";
import {
  generateDescription,
  generateImage,
  generateTitle,
  generateURL,
} from "@/modules/system/site/seo-generate.server";

/**
 * An SEO tab for everything with a page of its own. What Staff leave empty there, the storefront
 * fills in from the document itself (see `pageSeo`).
 */
export const configSeoPlugin = () =>
  seoPlugin({
    collections: [...SEO_COLLECTIONS],
    uploadsCollection: "images",
    interfaceName: "SeoMeta",
    tabbedUI: true,
    generateTitle,
    generateDescription,
    generateImage,
    generateURL,
  });
