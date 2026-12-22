import type { Access } from "payload";

import { hasRole, STAFF_ROLES } from "@/modules/system/auth/roles";

// Staff see every Order; a Customer with an Account sees their own. A Guest reaches theirs
// through the private link in its confirmation email, which the storefront resolves.
export const readOrders: Access = ({ req }) => {
  if (hasRole(req.user, ...STAFF_ROLES)) {
    return true;
  }

  return req.user ? { account: { equals: req.user.id } } : false;
};
