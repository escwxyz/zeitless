import type { ServerProps } from "payload";

import { AdminCreateFirstUser } from "./create-first-user.admin";
import { AdminSignIn } from "./sign-in.admin";

/**
 * Rendered after Payload's login view, which shows no form of its own when the local strategy
 * is off. With no users yet, it offers to create the first admin instead of signing in.
 */
export async function AdminAuth({ payload }: ServerProps) {
  const { totalDocs } = await payload.count({
    collection: "users",
    overrideAccess: true,
  });

  return totalDocs === 0 ? <AdminCreateFirstUser /> : <AdminSignIn />;
}
