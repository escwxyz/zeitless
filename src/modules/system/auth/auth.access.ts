import type { Access, FieldAccess } from "payload";

import { hasRole, STAFF_ROLES } from "./roles";

export const nobody: Access = () => false;

export const isAdmin: Access = ({ req }) => hasRole(req.user, "admin");

export const isStaff: Access = ({ req }) => hasRole(req.user, ...STAFF_ROLES);

export const isAdminOrSelf: Access = ({ req }) => {
  if (hasRole(req.user, "admin")) {
    return true;
  }

  return req.user ? { id: { equals: req.user.id } } : false;
};

export const isAdminField: FieldAccess = ({ req }) =>
  hasRole(req.user, "admin");

export const isStaffField: FieldAccess = ({ req }) =>
  hasRole(req.user, ...STAFF_ROLES);

export const hiddenField: FieldAccess = () => false;

export const anyone: Access = () => true;
