import { CartFlights } from "@/components/shop/cart-flights";
import { CartPanel } from "@/components/shop/cart-panel";
import { FilterPalette } from "@/components/shop/filter-palette";
import { MobileMenu } from "@/components/shop/mobile-menu";
import { SearchOverlay } from "@/components/shop/search-overlay";
import { DestinationDialog } from "@/modules/ecommerce/shipping/destination-dialog.component";
import { CookieSettings } from "@/modules/system/consent/cookie-settings.component";

/** What opens over a page. Import it through `DeferredPanels`, which loads it after the page. */
export function Panels() {
  return (
    <>
      <CartPanel />
      <FilterPalette />
      <SearchOverlay />
      <MobileMenu />
      <DestinationDialog />
      <CookieSettings />
      <CartFlights />
    </>
  );
}
