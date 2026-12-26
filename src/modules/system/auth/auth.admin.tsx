import type { ServerProps } from "payload";

import { authSearchSchema } from "./auth.schema";
import { AdminCreateFirstUser } from "./create-first-user.admin";
import { AdminSignIn } from "./sign-in.admin";

/**
 * Rendered after Payload's login view, which shows no form of its own when the local strategy
 * is off. With no users yet, it offers to create the first admin instead of signing in.
 */
export async function AdminAuth({ payload, searchParams }: ServerProps) {
  const { totalDocs } = await payload.count({
    collection: "users",
    overrideAccess: true,
  });

  // Set when a Google sign-in failed and returned here
  const { error: googleError } = authSearchSchema.parse(searchParams ?? {});

  return totalDocs === 0 ? (
    <AdminCreateFirstUser googleError={googleError} />
  ) : (
    <AdminSignIn googleError={googleError} />
  );
}
