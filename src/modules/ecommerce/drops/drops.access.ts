import type { Access } from "payload";

import { hasRole, STAFF_ROLES } from "@/modules/system/auth/roles";

// A Drop keeps the record of when its Pieces were released, so only unreleased ones go
export const deleteUnreleased: Access = ({ req }) =>
  hasRole(req.user, ...STAFF_ROLES) ? { releasedAt: { exists: false } } : false;
