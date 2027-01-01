import type { ReactElement } from "react";
import { render, toPlainText } from "react-email";

import DropReminder from "@/emails/drop-reminder";
import EmailChangeCode from "@/emails/email-change-code";
import EmailChanged from "@/emails/email-changed";
import NewsConfirmation from "@/emails/news-confirmation";
import OrderCancelled from "@/emails/order-cancelled";
import OrderConfirmation from "@/emails/order-confirmation";
import OrderShipped from "@/emails/order-shipped";
import SignInCode from "@/emails/sign-in-code";
import StaffPassword from "@/emails/staff-password";
import StaffReply from "@/emails/staff-reply";
import StaffRequest from "@/emails/staff-request";
import StaffWithdrawal from "@/emails/staff-withdrawal";
import WithdrawalReceived from "@/emails/withdrawal-received";
import WithdrawalRecorded from "@/emails/withdrawal-recorded";

import type { EmailMessage, RenderedEmail } from "./email-message";

interface ComposedEmail {
  subject: string;
  email: ReactElement;
}

/** Each email's subject and template. */
function compose(message: EmailMessage, siteName: string): ComposedEmail {
  switch (message.kind) {
    case "order-confirmation": {
      return {
        subject: `Your order ${message.order.orderNumber}`,
        email: <OrderConfirmation {...message} siteName={siteName} />,
      };
    }

    case "order-cancelled": {
      return {
        subject: `Order ${message.order.orderNumber} is cancelled`,
        email: <OrderCancelled {...message} siteName={siteName} />,
      };
    }

    case "order-shipped": {
      return {
        subject: `Order ${message.orderNumber} has shipped`,
        email: <OrderShipped {...message} siteName={siteName} />,
      };
    }

    case "withdrawal-received": {
      return {
        subject: `We received your withdrawal from order ${message.orderNumber}`,
        email: <WithdrawalReceived {...message} siteName={siteName} />,
      };
    }

    case "staff-withdrawal": {
      return {
        subject: `Withdrawal from order ${message.orderNumber}`,
        email: <StaffWithdrawal {...message} siteName={siteName} />,
      };
    }

    case "withdrawal-recorded": {
      return {
        subject: `Your return for order ${message.orderNumber}`,
        email: <WithdrawalRecorded {...message} siteName={siteName} />,
      };
    }

    case "sign-in-code": {
      return {
        subject: `${message.code} is your sign-in code`,
        email: <SignInCode {...message} siteName={siteName} />,
      };
    }

    case "email-change-code": {
      return {
        subject: `${message.code} confirms your new email address`,
        email: <EmailChangeCode {...message} siteName={siteName} />,
      };
    }

    case "email-changed": {
      return {
        subject: `Your ${siteName} email address was changed`,
        email: <EmailChanged {...message} siteName={siteName} />,
      };
    }

    case "staff-password": {
      return {
        subject: message.invited
          ? `Your ${siteName} admin account`
          : `Reset your ${siteName} admin password`,
        email: <StaffPassword {...message} siteName={siteName} />,
      };
    }

    case "news-confirmation": {
      return {
        subject: `Confirm your sign-up for ${siteName}'s news`,
        email: <NewsConfirmation {...message} siteName={siteName} />,
      };
    }

    case "drop-reminder": {
      return {
        subject: `${message.dropName} is live`,
        email: <DropReminder {...message} siteName={siteName} />,
      };
    }

    case "staff-request": {
      return {
        subject: "Someone is waiting in the chat",
        email: <StaffRequest {...message} siteName={siteName} />,
      };
    }

    case "staff-reply": {
      return {
        subject: `${message.staffName} from ${siteName} replied to you`,
        email: <StaffReply {...message} siteName={siteName} />,
      };
    }

    default: {
      throw new Error("No template for this email");
    }
  }
}

/** An email as it is sent: HTML from its template, with a plain-text version of the same. */
export async function renderEmail(
  message: EmailMessage,
  siteName: string
): Promise<RenderedEmail> {
  const { subject, email } = compose(message, siteName);
  const html = await render(email);

  return { to: message.to, subject, html, text: toPlainText(html) };
}
