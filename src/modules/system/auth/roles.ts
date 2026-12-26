/** Staff roles. Customers are a collection of their own and have none. */
export const ROLES = ["admin", "editor"] as const;

export type Role = (typeof ROLES)[number];

/** Roles that may sign in to the Payload admin panel. */
export const STAFF_ROLES: readonly Role[] = ROLES;

export function hasRole(
  user: { role?: string | null } | null | undefined,
  ...roles: readonly Role[]
): boolean {
  return roles.some((role) => role === user?.role);
}
