export const MAINTENANCE_PATH = "/maintenance";

/**
 * What stays reachable while the shop is closed: the admin panel, so Staff can prepare it, the
 * server functions the panel runs on, the APIs for sign-in and Stripe's webhook, and the rules for
 * crawlers, which would take the maintenance page for having none.
 */
const OPEN_PATHS = ["/admin", "/api", "/_serverFn", "/robots.txt"];

const isOpen = (pathname: string) =>
  OPEN_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`)
  );

/**
 * Where a request goes instead of the page it asked for, or null to answer it as usual. Once the
 * shop is open, the maintenance page leads home, so reloading it doesn't leave anyone stuck there.
 * `mode` is `MAINTENANCE_MODE`: only "true" closes the shop.
 */
export function maintenanceRedirect(
  pathname: string,
  mode: string
): string | null {
  const closed = mode === "true";

  if (pathname === MAINTENANCE_PATH) {
    return closed ? null : "/";
  }

  return closed && !isOpen(pathname) ? MAINTENANCE_PATH : null;
}
