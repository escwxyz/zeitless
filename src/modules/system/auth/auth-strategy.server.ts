import type { AuthStrategy } from "payload";

import { getAuth } from "./auth.server";

/**
 * Authenticates Payload requests (admin panel, REST, GraphQL, Local API with `req`) from the
 * Better Auth session cookie. Better Auth and Payload share the `users` table, so the session's
 * user id is the Payload user's id.
 */
export const betterAuthStrategy: AuthStrategy = {
  name: "better-auth",
  authenticate: async ({ headers, payload }) => {
    const session = await getAuth().api.getSession({ headers });

    if (!session) {
      return { user: null };
    }

    const user = await payload.findByID({
      collection: "users",
      id: session.user.id,
      depth: 0,
      disableErrors: true,
      overrideAccess: true,
    });

    return { user: user ? { ...user, collection: "users" } : null };
  },
};
