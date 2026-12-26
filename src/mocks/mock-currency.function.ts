import { createServerFn } from "@tanstack/react-start";

/** The visitor's chosen currency cookie, which the real `setCurrency` writes. Mock data only. */
export const getMockCurrency = createServerFn({ method: "GET" }).handler(
  async () => {
    const [{ getCookie }, { CURRENCY_COOKIE }] = await Promise.all([
      import("@tanstack/react-start/server"),
      import("@/modules/ecommerce/pricing/visitor-currency.server"),
    ]);

    return getCookie(CURRENCY_COOKIE) ?? null;
  }
);
