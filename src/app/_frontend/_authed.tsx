import { createFileRoute, redirect } from "@tanstack/react-router";

/** Pages that need an Account. Anyone else signs in first and then comes back. */
export const Route = createFileRoute("/_frontend/_authed")({
  beforeLoad: ({ context: { currentUser }, location }) => {
    if (currentUser === null) {
      throw redirect({ search: { redirect: location.href }, to: "/sign-in" });
    }

    return { currentUser };
  },
});
