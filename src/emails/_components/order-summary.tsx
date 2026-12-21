import { Column, Row, Section } from "react-email";

import type { OrderSummary as Summary } from "@/modules/system/notifications/email-message";

import { formatMoney } from "./money";

function Line({
  label,
  amount,
  strong = false,
}: {
  label: string;
  amount: string;
  strong?: boolean;
}) {
  const weight = strong ? "font-semibold" : "font-normal";

  return (
    <Row className="border-border border-b">
      <Column className={`py-2 text-sm ${weight}`}>{label}</Column>
      <Column className={`py-2 text-right text-sm ${weight}`}>{amount}</Column>
    </Row>
  );
}

/** The Order's Pieces, Shipping Rate and total, as charged. */
export function OrderSummary({ order }: { order: Summary }) {
  return (
    <Section className="my-6">
      {order.lines.map(({ title, price }) => (
        <Line amount={formatMoney(price)} key={title} label={title} />
      ))}
      <Line amount={formatMoney(order.shipping)} label="Shipping" />
      <Line amount={formatMoney(order.total)} label="Total" strong />
    </Section>
  );
}
