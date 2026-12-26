import {
  createFileRoute,
  getRouteApi,
  redirect,
  useNavigate,
} from "@tanstack/react-router";
import { useTransition } from "react";

import { AccountOrders } from "@/components/shop/dispatch/account-orders";
import { getAccountOrders } from "@/modules/ecommerce/orders/orders.function";
import { authClient } from "@/modules/system/auth/auth-client";
import { getSession } from "@/modules/system/auth/auth.function";
import { hasRole, STAFF_ROLES } from "@/modules/system/auth/roles";

const route = getRouteApi("/_frontend/account");

function AccountPage() {
  const { user } = route.useRouteContext();
  const { orders, readAt } = route.useLoaderData();
  const navigate = useNavigate();
  const [pending, startTransition] = useTransition();

  function handleSignOut() {
    startTransition(async () => {
      await authClient.signOut();
      await navigate({ to: "/" });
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
          <h1 className="font-editorial text-display text-ink">{user.name}</h1>
          <p className="meta-mono text-ink-secondary">{user.email}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          {hasRole(user, ...STAFF_ROLES) ? (
            <a className="btn-secondary btn-sm" href="/admin">
              Admin Panel
            </a>
          ) : null}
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
  loader: async () => await getAccountOrders(),
  // Loading attaches Guest Orders to the Account, which a hover must not do
  preload: false,
  component: AccountPage,
  head: () => ({ meta: [{ title: "Account · Zeitless" }] }),
});
