import { Link, usePayloadAPI } from "@payloadcms/ui";
import { formatAdminURL } from "payload/shared";
import { z } from "zod";

import {
  ORDER_STATE_LABELS,
  ORDER_STATES,
} from "@/modules/ecommerce/orders/order-state";
import type { StaffView } from "@/modules/support/conversations/conversation.schema";

import styles from "./inbox.module.css";

const orders = z.object({
  docs: z.array(
    z.object({
      id: z.string(),
      orderNumber: z.string(),
      state: z.enum(ORDER_STATES),
    })
  ),
});

function Orders({
  accountId,
  adminRoute,
}: {
  accountId: string;
  adminRoute: string;
}) {
  const [request] = usePayloadAPI("/api/orders", {
    initialParams: {
      depth: 0,
      limit: 5,
      select: { orderNumber: true, state: true },
      sort: "-paidAt",
      where: { account: { equals: accountId } },
    },
  });

  const found = orders.safeParse(request.data);

  if (!found.success) {
    return request.isLoading ? "Loading…" : "Couldn't load the Orders.";
  }

  return found.data.docs.length === 0 ? (
    "None"
  ) : (
    <ul className={styles.orders}>
      {found.data.docs.map(({ id, orderNumber, state }) => (
        <li key={id}>
          <Link
            href={formatAdminURL({
              adminRoute,
              path: `/collections/orders/${id}`,
            })}
          >
            {orderNumber}
          </Link>{" "}
          {ORDER_STATE_LABELS[state]}
        </li>
      ))}
    </ul>
  );
}

/** What the shop knows about who Staff are talking to. */
export function VisitorDetails({
  adminRoute,
  visitor: { account, email, here, page },
}: {
  adminRoute: string;
  visitor: StaffView["visitor"];
}) {
  return (
    <aside aria-label="Visitor" className={styles.details}>
      <dl>
        <dt>Visitor</dt>
        <dd>{here ? "In the chat" : "Has left"}</dd>
        {account === null ? (
          <>
            <dt>Email</dt>
            <dd>
              {email === null ? (
                "Not given"
              ) : (
                <>
                  {email}
                  <span className={styles.hint}>
                    Typed in the chat, so don&apos;t share Order details
                  </span>
                </>
              )}
            </dd>
          </>
        ) : (
          <>
            <dt>Account</dt>
            <dd>
              <Link
                href={formatAdminURL({
                  adminRoute,
                  path: `/collections/customers/${account.id}`,
                })}
              >
                {account.email}
              </Link>
              {account.name === "" ? null : (
                <span className={styles.hint}>{account.name}</span>
              )}
            </dd>
            <dt>Orders</dt>
            <dd>
              <Orders accountId={account.id} adminRoute={adminRoute} />
            </dd>
          </>
        )}
        <dt>Last wrote from</dt>
        <dd>
          {page === null ? (
            "Unknown"
          ) : (
            <a href={page} rel="noreferrer" target="_blank">
              {page}
            </a>
          )}
        </dd>
      </dl>
    </aside>
  );
}
