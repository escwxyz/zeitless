/** An amount ready to print, in one currency. */
export interface Money {
  amount: number;
  currency: string;
}

export const money = (amount: number, currency: string): Money => ({
  amount,
  currency,
});

export interface OrderSummary {
  orderNumber: string;
  /** The private link to the Order. Only in the confirmation, which is the one place it is sent. */
  link?: string;
  lines: { title: string; price: Money }[];
  shipping: Money;
  total: Money;
}

/** Every email the shop sends. Each one goes through the Queue. */
export type EmailMessage =
  | {
      kind: "order-confirmation";
      to: string;
      order: OrderSummary & { link: string };
      cancellationWindowClosesAt: string;
      /** Outside the EU, duties and taxes are paid on delivery. */
      dutiesOnDelivery: boolean;
    }
  | {
      kind: "order-cancelled";
      to: string;
      order: OrderSummary;
      refund: Money;
    }
  | {
      kind: "order-shipped";
      to: string;
      orderNumber: string;
      /** The titles of the Pieces in this Shipment. */
      pieces: string[];
      /** Whether other Pieces of the Order are still to be sent in their own Shipments. */
      moreToFollow: boolean;
      carrier: string;
      trackingNumber: string;
      trackingUrl: string | null;
    }
  | {
      /** The proof of receipt a Customer gets for a Withdrawal they sent on the website. */
      kind: "withdrawal-received";
      to: string;
      orderNumber: string;
      customerName: string;
      pieces: string[];
      receivedAt: string;
      /** The Legal Page with the terms and the address to send Pieces back to. */
      policyUrl: string;
    }
  | {
      /** To Staff, about the same Withdrawal. */
      kind: "staff-withdrawal";
      to: string;
      orderNumber: string;
      customerName: string;
      pieces: string[];
      receivedAt: string;
      /** Whether the whole Order has already left. */
      sent: boolean;
      url: string;
    }
  | {
      kind: "withdrawal-recorded";
      to: string;
      orderNumber: string;
      pieces: string[];
      refund: Money;
      deduction: Money;
    }
  | {
      kind: "sign-in-code";
      to: string;
      code: string;
    }
  | {
      /** To the address a Customer wants to change to. */
      kind: "email-change-code";
      to: string;
      code: string;
    }
  | {
      /** To the address they changed from, in case it wasn't them. */
      kind: "email-changed";
      to: string;
      /** The new address. */
      email: string;
    }
  | {
      kind: "staff-password";
      to: string;
      url: string;
      /** Whether an admin just created the account, rather than its owner forgetting. */
      invited: boolean;
    }
  | {
      kind: "news-confirmation";
      to: string;
      url: string;
    }
  | {
      kind: "drop-reminder";
      to: string;
      dropName: string;
      dropUrl: string;
    }
  | {
      /** To Staff, when a visitor waits and nobody is there to notice. */
      kind: "staff-request";
      to: string;
      url: string;
    }
  | {
      /** To a visitor who left the chat before Staff answered. */
      kind: "staff-reply";
      to: string;
      staffName: string;
      messages: { id: string; text: string }[];
      url: string;
      /** Whether the link asks them to sign in. */
      needsAccount: boolean;
    };

/** What an email's template shows: its message, less who it goes to, and the shop's name. */
export type EmailProps<Kind extends EmailMessage["kind"]> = Omit<
  Extract<EmailMessage, { kind: Kind }>,
  "kind" | "to"
> & { siteName: string };

export interface RenderedEmail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/** The carrier's public tracking page, where the shop knows it. */
export function trackingUrl(
  carrier: string,
  trackingNumber: string
): string | null {
  const number = encodeURIComponent(trackingNumber);

  switch (carrier.trim().toLowerCase()) {
    case "dhl": {
      return `https://www.dhl.de/en/privatkunden/pakete-empfangen/verfolgen.html?piececode=${number}`;
    }

    case "dpd": {
      return `https://tracking.dpd.de/status/en_US/parcel/${number}`;
    }

    case "ups": {
      return `https://www.ups.com/track?tracknum=${number}`;
    }

    default: {
      return null;
    }
  }
}
