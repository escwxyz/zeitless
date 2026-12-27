import { createFileRoute, getRouteApi, redirect } from "@tanstack/react-router";
import { useTransition } from "react";

import { AccountOrders } from "@/components/shop/dispatch/account-orders";
import { useSessionChange } from "@/hooks/use-session-change";
import { getAccountOrders } from "@/modules/ecommerce/orders/orders.function";
import { authClient } from "@/modules/system/auth/auth-client";
import { forgetCurrentUser } from "@/modules/system/auth/current-user";
import { pageTitle } from "@/modules/system/site/page-title";

const route = getRouteApi("/_frontend/_authed/account");

function AccountPage() {
  const { currentUser: user } = route.useRouteContext();
  const { orders, readAt } = route.useLoaderData();
  const changeSession = useSessionChange();
  const [pending, startTransition] = useTransition();

  function handleSignOut() {
    startTransition(async () => {
      await authClient.signOut();
      await changeSession("/");
    });
  }

  return (
    <main
      className="mx-auto flex max-w-[1440px] flex-col gap-12 px-5 pt-12 pb-16 md:px-10 md:pt-16"
      id="main"
    >
      <header className="border-hairline flex flex-col gap-6 border-b pb-8 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-2.5">
          <p className="eyebrow text-ink-muted">Customer Account</p>
          <h1 className="font-editorial text-display text-ink">
            {user.name === "" ? "Your Account" : user.name}
          </h1>
          <p className="meta-mono text-ink-secondary">{user.email}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            className="btn-secondary btn-sm"
            disabled={pending}
            onClick={handleSignOut}
            type="button"
          >
            {pending ? "Signing out…" : "Sign Out"}
          </button>
        </div>
      </header>

      <section aria-labelledby="orders-heading" className="flex flex-col gap-6">
        <div className="flex items-baseline justify-between gap-4">
          <h2
            className="font-editorial text-headline text-ink"
            id="orders-heading"
          >
            Your Orders
          </h2>
          <span className="meta-mono text-ink-muted">
            {String(orders.length).padStart(2, "0")}{" "}
            {orders.length === 1 ? "Order" : "Orders"}
          </span>
        </div>

        <AccountOrders
          emailVerified={user.emailVerified}
          orders={orders}
          readAt={readAt}
        />
      </section>
    </main>
  );
}

export const Route = createFileRoute("/_frontend/_authed/account")({
  loader: async ({ location }) => {
    const account = await getAccountOrders();

    // Signed out since the layout's guard last looked, for example in another tab
    if (account === null) {
      forgetCurrentUser();

      throw redirect({ search: { redirect: location.href }, to: "/sign-in" });
    }

    return account;
  },
  // Loading attaches Guest Orders to the Account, which a hover must not do
  preload: false,
  component: AccountPage,
  head: ({ matches }) => ({
    meta: [{ title: pageTitle(matches, "Account") }],
  }),
});
