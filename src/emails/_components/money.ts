import type { Money } from "@/modules/system/notifications/email-message";

/** An amount in minor units, printed in its currency. */
export const formatMoney = ({ amount, currency }: Money) =>
  new Intl.NumberFormat("en", { style: "currency", currency }).format(
    amount / 100
  );
