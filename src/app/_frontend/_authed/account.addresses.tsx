import { createFileRoute, getRouteApi } from "@tanstack/react-router";

import { AccountHeading } from "@/components/shop/account/account-heading";
import { AddressCard } from "@/components/shop/account/address-card";
import { signedInOnly } from "@/components/shop/account/signed-in-only";
import { getAccountAddresses } from "@/modules/ecommerce/shipping/account-addresses.function";
import { COUNTRY_OPTIONS } from "@/modules/ecommerce/shipping/countries";
import { pageSeo } from "@/modules/system/site/seo";

const route = getRouteApi("/_frontend/_authed/account/addresses");
const layout = getRouteApi("/_frontend");

function AddressesPage() {
  const { invoiceAddress, shippingAddress } = route.useLoaderData();
  const { countries } = layout.useLoaderData();

  return (
    <>
      <AccountHeading>Addresses</AccountHeading>
      <p className="text-ink-secondary -mt-3 max-w-[58ch] text-sm text-pretty">
        We fill these in at your next Checkout, where you can still change them.
        Orders you already placed keep the addresses they were placed with.
      </p>
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <AddressCard
          address={shippingAddress}
          countries={countries}
          description="Where we send your Orders."
          empty="No shipping address saved."
          kind="shippingAddress"
          title="Shipping Address"
        />
        <AddressCard
          address={invoiceAddress}
          countries={COUNTRY_OPTIONS}
          description="Who your Orders are invoiced to."
          empty="Same as your shipping address."
          kind="invoiceAddress"
          title="Invoice Address"
        />
      </div>
    </>
  );
}

export const Route = createFileRoute("/_frontend/_authed/account/addresses")({
  loader: async ({ location }) =>
    await signedInOnly(getAccountAddresses(), location),
  component: AddressesPage,
  head: ({ matches }) =>
    pageSeo(matches, { title: "Addresses", noIndex: true }),
});
