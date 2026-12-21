import type { Access } from "payload";

import { hasRole, STAFF_ROLES } from "@/modules/system/auth/roles";

import { PUBLIC_PIECE_STATES } from "./piece-state";

// Customers see every Piece except Drafts; Staff see all of them
export const readPieces: Access = ({ req }) =>
  hasRole(req.user, ...STAFF_ROLES)
    ? true
    : { state: { in: [...PUBLIC_PIECE_STATES] } };

// Only a Piece that was never listed can be deleted; anything else is Retired instead
export const deleteDrafts: Access = ({ req }) =>
  hasRole(req.user, ...STAFF_ROLES) ? { state: { equals: "draft" } } : false;
