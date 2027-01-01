import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/** How the signed-in Account is secured, or `null` when nobody is signed in. */
export const getAccountSecurity = createServerFn({ method: "GET" }).handler(
  async () => {
    const [{ currentSession }, { shopPayload }, { accountSecurity }] =
      await Promise.all([
        import("./session.server"),
        import("@/lib/payload.server"),
        import("./account-security.server"),
      ]);

    const current = await currentSession();

    return current === null
      ? null
      : await accountSecurity(await shopPayload(), {
          accountId: current.user.id,
          sessionId: current.session.id,
        });
  }
);

/** Signs one of the Account's devices out. */
export const signOutDevice = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data: { id } }) => {
    const [
      { getRequestHeaders },
      { getAuth },
      { currentSession },
      { shopPayload },
      { sessionToken },
    ] = await Promise.all([
      import("@tanstack/react-start/server"),
      import("./auth.server"),
      import("./session.server"),
      import("@/lib/payload.server"),
      import("./account-security.server"),
    ]);

    const current = await currentSession();

    const token =
      current === null
        ? null
        : await sessionToken(await shopPayload(), current.user.id, id);

    // Already signed out otherwise
    if (token !== null) {
      await getAuth().api.revokeSession({
        headers: getRequestHeaders(),
        body: { token },
      });
    }
  });
