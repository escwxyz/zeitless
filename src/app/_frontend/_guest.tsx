import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { authSearchSchema } from "@/modules/system/auth/auth.schema";

function GuestLayout() {
  return (
    <main
      className="mx-auto flex w-full max-w-md flex-col gap-8 px-5 py-16 md:py-24"
      id="main"
    >
      <Outlet />
    </main>
  );
}

/** Signing in and up. Someone already signed in goes straight to where they were headed. */
export const Route = createFileRoute("/_frontend/_guest")({
  validateSearch: authSearchSchema,
  beforeLoad: ({ context: { currentUser }, search }) => {
    if (currentUser !== null) {
      throw redirect({ href: search.redirect ?? "/account" });
    }
  },
  component: GuestLayout,
});
