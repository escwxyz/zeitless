import { describe, expect, it } from "vite-plus/test";

import { maintenanceRedirect } from "./maintenance";

describe(maintenanceRedirect, () => {
  it.each([
    "/",
    "/shop",
    "/pieces/some-jacket",
    "/legal/imprint",
    "/nowhere",
    "/administrator",
    "/maintenance/more",
  ])("sends %s to the maintenance page while closed", (pathname) => {
    expect(maintenanceRedirect(pathname, "true")).toBe("/maintenance");
  });

  it.each([
    "/maintenance",
    "/admin",
    "/admin/collections/pieces",
    "/api/auth/get-session",
    "/api/stripe/webhook",
    "/_serverFn/abc",
    "/robots.txt",
  ])("leaves %s alone while closed", (pathname) => {
    expect(maintenanceRedirect(pathname, "true")).toBeNull();
  });

  it("only moves the maintenance page itself once open", () => {
    expect(maintenanceRedirect("/shop", "false")).toBeNull();
    expect(maintenanceRedirect("/maintenance", "false")).toBe("/");
  });
});
