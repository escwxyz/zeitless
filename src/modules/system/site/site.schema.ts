import { z } from "zod";

import { LEGAL_PAGES } from "./legal-pages";

export const legalPageSlug = z.enum(LEGAL_PAGES.map(({ slug }) => slug));
