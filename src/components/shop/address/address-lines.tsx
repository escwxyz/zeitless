import type { OrderView } from "@/modules/ecommerce/orders/order-view.server";
import type { Address } from "@/modules/ecommerce/shipping/address.schema";

const regions = new Intl.DisplayNames(["en"], { type: "region" });

/** An address as it is written on a parcel. */
export function AddressLines({
  address,
}: {
  address: Address | OrderView["shippingAddress"];
}) {
  const lines = [
    address.name,
    address.line1,
    address.line2,
    [address.postalCode, address.city, address.region]
      .filter((part) => part !== null && part !== undefined && part !== "")
      .join(" "),
    regions.of(address.country),
  ].filter((line) => line !== null && line !== undefined && line !== "");

  return (
    <address className="text-ink-secondary text-sm leading-relaxed break-words whitespace-pre-line not-italic">
      {lines.join("\n")}
    </address>
  );
}
