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
