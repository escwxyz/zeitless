import { createFileRoute, getRouteApi, Outlet } from "@tanstack/react-router";

import { AccountSidebar } from "@/components/shop/account/account-sidebar";

const route = getRouteApi("/_frontend/_authed/account");

function AccountLayout() {
  const { currentUser } = route.useRouteContext();

  return (
    <div className="mx-auto grid max-w-[1440px] gap-10 px-5 pt-12 pb-16 md:px-10 md:pt-16 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-16">
      <AccountSidebar user={currentUser} />
      <main className="flex min-w-0 flex-col gap-8" id="main">
        <Outlet />
      </main>
    </div>
  );
}

/** Every page of the Account, beside its sidebar. */
export const Route = createFileRoute("/_frontend/_authed/account")({
  component: AccountLayout,
});
