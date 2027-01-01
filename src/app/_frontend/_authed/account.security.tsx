import { createFileRoute, getRouteApi } from "@tanstack/react-router";
import { z } from "zod";

import { AccountHeading } from "@/components/shop/account/account-heading";
import { signedInOnly } from "@/components/shop/account/signed-in-only";
import { getAccountSecurity } from "@/modules/system/auth/account-security.function";
import { ChangeEmail } from "@/modules/system/auth/change-email.component";
import { ChangeName } from "@/modules/system/auth/change-name.component";
import { DeleteAccount } from "@/modules/system/auth/delete-account.component";
import { Devices } from "@/modules/system/auth/devices.component";
import { GoogleConnection } from "@/modules/system/auth/google-connection.component";
import { SignInAgain } from "@/modules/system/auth/sign-in-again.component";
import { pageSeo } from "@/modules/system/site/seo";

const route = getRouteApi("/_frontend/_authed/account/security");

function SecurityPage() {
  const { currentUser } = route.useRouteContext();
  const { devices, googleId, signedInRecently } = route.useLoaderData();
  const { error } = route.useSearch();

  return (
    <>
      <AccountHeading>Sign-in &amp; Security</AccountHeading>
      {signedInRecently ? null : <SignInAgain />}
      <div className="divide-hairline -mt-8 flex flex-col divide-y">
        <ChangeName name={currentUser.name} />
        <ChangeEmail email={currentUser.email} locked={!signedInRecently} />
        <GoogleConnection
          email={currentUser.email}
          error={error}
          googleId={googleId}
          locked={!signedInRecently}
        />
        <Devices devices={devices} />
        <DeleteAccount locked={!signedInRecently} />
      </div>
    </>
  );
}

export const Route = createFileRoute("/_frontend/_authed/account/security")({
  // Connecting Google returns with `?error=` when it fails
  validateSearch: z.object({ error: z.string().optional().catch(undefined) }),
  loader: async ({ location }) =>
    await signedInOnly(getAccountSecurity(), location),
  component: SecurityPage,
  head: ({ matches }) =>
    pageSeo(matches, { title: "Sign-in & Security", noIndex: true }),
});
