import {
  createFileRoute,
  getRouteApi,
  redirect,
  useNavigate,
} from "@tanstack/react-router";
import { useTransition } from "react";

import { OrderDetails } from "@/modules/ecommerce/orders/order-details.component";
import { getAccountOrders } from "@/modules/ecommerce/orders/orders.function";
import { authClient } from "@/modules/system/auth/auth-client";
import { getSession } from "@/modules/system/auth/auth.function";
import { hasRole, STAFF_ROLES } from "@/modules/system/auth/roles";

const route = getRouteApi("/_frontend/account");

function AccountPage() {
  const { user } = route.useRouteContext();
  const orders = route.useLoaderData();
  const navigate = useNavigate();
  const [pending, startTransition] = useTransition();

  function handleSignOut() {
    startTransition(async () => {
      await authClient.signOut();
      await navigate({ to: "/" });
    });
  }

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 px-4 py-16">
      <h1 className="text-2xl font-semibold">Hi, {user.name}</h1>
      <p>
        Signed in as {user.email} ({user.role})
      </p>
      {hasRole(user, ...STAFF_ROLES) ? (
        <a className="underline" href="/admin">
          Open the admin panel
        </a>
      ) : null}
      <section className="flex flex-col gap-6">
        <h2 className="text-xl font-semibold">Your Orders</h2>
        {orders.length === 0 ? (
          <p>
            {user.emailVerified
              ? "No Orders yet."
              : "Confirm your email address to see the Orders you placed with it."}
          </p>
        ) : (
          orders.map((order) => (
            <OrderDetails key={order.orderNumber} order={order} />
          ))
        )}
      </section>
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
  loader: async () => await getAccountOrders(),
  component: AccountPage,
  head: () => ({ meta: [{ title: "Your account" }] }),
});
