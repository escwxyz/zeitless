"use client";

import { Button, toast, useDocumentInfo } from "@payloadcms/ui";
import { useState, useTransition } from "react";
import { z } from "zod";

import styles from "./order-actions.module.css";

// The edit view's data has each line's Piece as an ID or populated, depending on depth
const linePiece = z.union([
  z.string().transform((piece) => ({ piece, title: piece })),
  z
    .object({ id: z.string(), title: z.string() })
    .transform(({ id, title }) => ({ piece: id, title })),
]);

const orderData = z.object({
  state: z.string(),
  lines: z.array(
    z.object({ piece: linePiece }).transform(({ piece }) => piece)
  ),
});

const failure = z.object({ message: z.string() });

type Outcome = "available" | "retired";

interface CancelRequest {
  reason?: string;
  outcomes: Record<string, Outcome>;
}

/** Posts to one of the Orders collection's endpoints. Resolves to an error to show, or null. */
async function post(path: string, body: CancelRequest | null = null) {
  const response = await fetch(path, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });

  if (response.ok) {
    return null;
  }

  const parsed = failure.safeParse(await response.json());

  return parsed.success ? parsed.data.message : "Something went wrong.";
}

function showOutcome(error: string | null) {
  if (error === null) {
    window.location.reload();
  } else {
    toast.error(error);
  }
}

function CancelForm({
  id,
  lines,
}: {
  id: string;
  lines: { piece: string; title: string }[];
}) {
  const [outcomes, setOutcomes] = useState<Record<string, Outcome>>({});
  const [reason, setReason] = useState("");
  const [pending, startTransition] = useTransition();

  return (
    <div className={styles.cancel}>
      {lines.map(({ piece, title }) => (
        <label key={piece}>
          {title}{" "}
          <select
            onChange={(event) => {
              const outcome =
                event.target.value === "retired" ? "retired" : "available";

              setOutcomes((previous) => ({ ...previous, [piece]: outcome }));
            }}
            value={outcomes[piece] ?? "available"}
          >
            <option value="available">Back on sale</option>
            <option value="retired">Retire</option>
          </select>
        </label>
      ))}
      <label>
        Reason{" "}
        <input
          onChange={(event) => {
            setReason(event.target.value);
          }}
          value={reason}
        />
      </label>
      <Button
        buttonStyle="destructive"
        disabled={pending}
        onClick={() => {
          startTransition(async () => {
            showOutcome(
              await post(`/api/orders/${id}/cancel`, {
                outcomes,
                reason: reason === "" ? undefined : reason,
              })
            );
          });
        }}
      >
        Cancel and refund in full
      </Button>
    </div>
  );
}

function CancelAction({
  id,
  lines,
}: {
  id: string;
  lines: { piece: string; title: string }[];
}) {
  const [open, setOpen] = useState(false);

  return open ? (
    <CancelForm id={id} lines={lines} />
  ) : (
    <Button
      buttonStyle="secondary"
      onClick={() => {
        setOpen(true);
      }}
    >
      Cancel Order
    </Button>
  );
}

/** Staff actions on an Order that the commerce module carries out. */
export function OrderActions() {
  const { id, initialData } = useDocumentInfo();
  const [pending, startTransition] = useTransition();
  const order = orderData.safeParse(initialData);

  if (id === undefined || !order.success) {
    return null;
  }

  const orderId = String(id);
  const { state, lines } = order.data;

  return (
    <div className={styles.actions}>
      {state === "shipped" ? (
        <Button
          buttonStyle="secondary"
          disabled={pending}
          onClick={() => {
            startTransition(async () => {
              showOutcome(await post(`/api/orders/${orderId}/delivered`));
            });
          }}
        >
          Mark delivered
        </Button>
      ) : null}
      {state === "paid" || state === "confirmed" ? (
        <CancelAction id={orderId} lines={lines} />
      ) : null}
    </div>
  );
}
