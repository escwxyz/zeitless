import type { Access, Where } from "payload";

import { hasRole, STAFF_ROLES } from "@/modules/system/auth/roles";

const publishedBy = (now: Date): Where => ({
  and: [
    { _status: { equals: "published" } },
    { publishedAt: { less_than_equal: now.toISOString() } },
  ],
});

// Customers see a published Article once its publish date has come; Staff see all of them
export const readArticles: Access = ({ req }) =>
  hasRole(req.user, ...STAFF_ROLES) ? true : publishedBy(new Date());
