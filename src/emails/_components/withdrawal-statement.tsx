import { Section, Text } from "react-email";

import { formatTime } from "./time";

/** What a Customer sent when they withdrew, and when it reached the shop. */
export function WithdrawalStatement({
  customerName,
  orderNumber,
  pieces,
  receivedAt,
}: {
  customerName: string;
  orderNumber: string;
  pieces: readonly string[];
  receivedAt: string;
}) {
  const rows = [
    ["Name", customerName],
    ["Order", orderNumber],
    ["Withdrawn from", pieces.join(", ")],
    ["Received", formatTime(receivedAt)],
  ];

  return (
    <Section className="my-6">
      {rows.map(([label, value]) => (
        <Text className="my-2 text-sm leading-5" key={label}>
          <strong>{label}:</strong> {value}
        </Text>
      ))}
    </Section>
  );
}
