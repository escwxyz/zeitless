import { createFileRoute, redirect } from "@tanstack/react-router";

// Signing in opens an Account on first use, so there is no separate sign-up
export const Route = createFileRoute("/_frontend/_guest/sign-up")({
  beforeLoad: ({ search }) => {
    throw redirect({ search, to: "/sign-in" });
  },
});
