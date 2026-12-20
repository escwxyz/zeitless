import {
  createFileRoute,
  getRouteApi,
  redirect,
  useNavigate,
} from "@tanstack/react-router";
import { useTransition } from "react";

import { authClient } from "@/lib/auth/client";
import { getSession } from "@/lib/auth/functions";
import { hasRole, STAFF_ROLES } from "@/lib/auth/roles";

const route = getRouteApi("/_frontend/account");

function AccountPage() {
  const { user } = route.useRouteContext();
  const navigate = useNavigate();
  const [pending, startTransition] = useTransition();

  function handleSignOut() {
    startTransition(async () => {
      await authClient.signOut();
      await navigate({ to: "/" });
    });
  }

  return (
    <main className="mx-auto flex max-w-sm flex-col gap-4 px-4 py-16">
      <h1 className="text-2xl font-semibold">Hi, {user.name}</h1>
      <p>
        Signed in as {user.email} ({user.role})
      </p>
      {hasRole(user, ...STAFF_ROLES) ? (
        <a className="underline" href="/admin">
          Open the admin panel
        </a>
      ) : null}
      <button
        className="self-start rounded border px-3 py-2 disabled:opacity-50"
        disabled={pending}
        onClick={handleSignOut}
        type="button"
      >
        Sign out
      </button>
    </main>
  );
}

export const Route = createFileRoute("/_frontend/account")({
  beforeLoad: async ({ location }) => {
    const session = await getSession();

    if (!session) {
      throw redirect({
        search: { redirect: location.href },
        to: "/sign-in",
      });
    }

    return { user: session.user };
  },
  component: AccountPage,
  head: () => ({ meta: [{ title: "Your account" }] }),
});
