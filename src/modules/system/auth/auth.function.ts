import { createServerFn } from "@tanstack/react-start";

/** The signed-in Customer, as much of them as the storefront shows, or `null`. */
export const getCurrentUser = createServerFn({ method: "GET" }).handler(
  async () => {
    const [{ getRequestHeaders }, { getAuth }] = await Promise.all([
      import("@tanstack/react-start/server"),
      import("./auth.server"),
    ]);

    try {
      const session = await getAuth().api.getSession({
        headers: getRequestHeaders(),
      });

      if (session === null) {
        return null;
      }

      const { id, name, email, emailVerified } = session.user;

      return { id, name, email, emailVerified };
    } catch (error) {
      // Every storefront page asks. Browsing must work even when signing in doesn't.
      console.error("Could not read the session", error);

      return null;
    }
  }
);

export type CurrentUser = NonNullable<
  Awaited<ReturnType<typeof getCurrentUser>>
>;
