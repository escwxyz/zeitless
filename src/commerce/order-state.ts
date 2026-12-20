export const ORDER_STATES = [
  "paid",
  "confirmed",
  "shipped",
  "delivered",
  "cancelled",
] as const;

export type OrderState = (typeof ORDER_STATES)[number];

export const ORDER_STATE_LABELS: Record<OrderState, string> = {
  paid: "Paid",
  confirmed: "Confirmed",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

/** States in which Staff may enter or correct an Order's Shipment. */
export const SHIPPABLE_ORDER_STATES: readonly OrderState[] = [
  "confirmed",
  "shipped",
];

export const CHECKOUT_STATES = [
  "active",
  "completed",
  "abandoned",
  "expired",
] as const;

export type CheckoutState = (typeof CHECKOUT_STATES)[number];

export const CHECKOUT_STATE_LABELS: Record<CheckoutState, string> = {
  active: "Active",
  completed: "Completed",
  abandoned: "Abandoned",
  expired: "Expired",
};
