"use client";

import {
  Button,
  DialogBody,
  DialogFooter,
  DialogHeader,
  DialogModal,
  SelectInput,
  TextareaInput,
  toast,
  useDocumentInfo,
  useModal,
  usePayloadAPI,
} from "@payloadcms/ui";
import { useState, useTransition } from "react";
import { z } from "zod";

import styles from "./order-actions.module.css";

// The edit view's data has each line's Piece as an ID or populated, depending on depth
const linePiece = z.union([
  z.string(),
  z.object({ id: z.string() }).transform(({ id }) => id),
]);

const orderData = z.object({
  state: z.string(),
  lines: z.array(
    z.object({ piece: linePiece }).transform(({ piece }) => piece)
  ),
});

const pieceTitles = z.object({
  docs: z.array(z.object({ id: z.string(), title: z.string() })),
});

const failure = z.object({ message: z.string() });

type Outcome = "available" | "retired";

const OUTCOME_OPTIONS = [
  { label: "Back on sale", value: "available" },
  { label: "Retire", value: "retired" },
];

interface CancelRequest {
  reason?: string;
  outcomes: Record<string, Outcome>;
}

/** Posts to one of the Orders collection's endpoints. Resolves to an error to show, or null. */
async function post(path: string, body: CancelRequest | null = null) {
  try {
    const response = await fetch(path, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body ?? {}),
    });

    if (response.ok) {
      return null;
    }

    return failure.parse(await response.json()).message;
  } catch {
    // The request never arrived, or the answer didn't say why it failed
    return "Something went wrong.";
  }
}

function showOutcome(error: string | null) {
  if (error === null) {
    window.location.reload();
  } else {
    toast.error(error);
  }
}

/** The titles of an Order's Pieces by ID, as the edit view often has only their IDs. */
function usePieceTitles(pieces: string[]) {
  const [request] = usePayloadAPI("/api/pieces", {
    initialParams: {
      depth: 0,
      pagination: false,
      select: { title: true },
      where: { id: { in: pieces } },
    },
  });

  const found = pieceTitles.safeParse(request.data);

  return {
    loading: request.isLoading,
    titles: new Map(
      found.success ? found.data.docs.map(({ id, title }) => [id, title]) : []
    ),
  };
}

function CancelForm({
  id,
  pieces,
  onKeep,
}: {
  id: string;
  pieces: string[];
  onKeep: () => void;
}) {
  const [outcomes, setOutcomes] = useState<Record<string, Outcome>>({});
  const [reason, setReason] = useState("");
  const [pending, startTransition] = useTransition();
  const { loading, titles } = usePieceTitles(pieces);

  return (
    <>
      <DialogBody>
        <div className={styles.cancel}>
          <p>
            The Customer is refunded in full and told by email. This can&apos;t
            be undone.
          </p>
          {pieces.map((piece) => (
            <SelectInput
              isClearable={false}
              key={piece}
              label={loading ? "Loading…" : (titles.get(piece) ?? piece)}
              name={`outcome-${piece}`}
              onChange={(option) => {
                const outcome =
                  !Array.isArray(option) && option.value === "retired"
                    ? "retired"
                    : "available";

                setOutcomes((previous) => ({ ...previous, [piece]: outcome }));
              }}
              options={OUTCOME_OPTIONS}
              path={`outcome-${piece}`}
              readOnly={pending}
              value={outcomes[piece] ?? "available"}
            />
          ))}
          <TextareaInput
            label="Reason (optional)"
            onChange={(event) => {
              setReason(event.target.value);
            }}
            path="cancel-reason"
            readOnly={pending}
            rows={2}
            value={reason}
          />
        </div>
      </DialogBody>
      <DialogFooter>
        {/* Not `DialogCancel`, which can't be disabled while the Order is being cancelled */}
        <Button
          buttonStyle="secondary"
          disabled={pending}
          margin={false}
          onClick={onKeep}
          size="medium"
        >
          Keep Order
        </Button>
        <Button
          buttonStyle="destructive"
          loading={pending}
          margin={false}
          onClick={() => {
            startTransition(async () => {
              showOutcome(
                await post(`/api/orders/${id}/cancel`, {
                  outcomes,
                  reason: reason.trim() === "" ? undefined : reason.trim(),
                })
              );
            });
          }}
          size="medium"
        >
          Cancel and refund in full
        </Button>
      </DialogFooter>
    </>
  );
}

function CancelAction({ id, pieces }: { id: string; pieces: string[] }) {
  const { closeModal, openModal } = useModal();
  const slug = `cancel-order-${id}`;

  return (
    <>
      <Button
        buttonStyle="secondary"
        margin={false}
        onClick={() => {
          openModal(slug);
        }}
      >
        Cancel Order
      </Button>
      <DialogModal slug={slug}>
        <DialogHeader showClose title="Cancel this Order?" />
        <CancelForm
          id={id}
          onKeep={() => {
            closeModal(slug);
          }}
          pieces={pieces}
        />
      </DialogModal>
    </>
  );
}

/** Staff actions on an Order that the commerce module carries out. */
export function OrderActions() {
  const { id, initialData } = useDocumentInfo();
  const order = orderData.safeParse(initialData);

  if (id === undefined || !order.success) {
    return null;
  }

  const orderId = String(id);
  const { state, lines } = order.data;

  return (
    <div className={styles.actions}>
      {state === "paid" || state === "confirmed" ? (
        <CancelAction id={orderId} pieces={lines} />
      ) : null}
    </div>
  );
}
