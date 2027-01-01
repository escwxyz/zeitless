import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_frontend/_authed/account/")({
  beforeLoad: () => {
    throw redirect({ replace: true, to: "/account/orders" });
  },
});
