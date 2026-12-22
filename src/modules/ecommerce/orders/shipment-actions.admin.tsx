"use client";

import { Button, toast, useDocumentInfo } from "@payloadcms/ui";
import { useTransition } from "react";
import { z } from "zod";

import styles from "./order-actions.module.css";

const shipmentData = z.object({
  sentAt: z.string().nullish(),
  deliveredAt: z.string().nullish(),
});

const failure = z.object({ message: z.string() });

/** Staff actions on a Shipment that the commerce module carries out. */
export function ShipmentActions() {
  const { id, initialData } = useDocumentInfo();
  const [pending, startTransition] = useTransition();
  const shipment = shipmentData.safeParse(initialData);

  if (
    id === undefined ||
    !shipment.success ||
    (shipment.data.sentAt ?? "") === "" ||
    (shipment.data.deliveredAt ?? "") !== ""
  ) {
    return null;
  }

  return (
    <div className={styles.actions}>
      <Button
        buttonStyle="secondary"
        disabled={pending}
        onClick={() => {
          startTransition(async () => {
            const response = await fetch(
              `/api/shipments/${String(id)}/delivered`,
              { method: "POST", credentials: "include" }
            );

            if (response.ok) {
              window.location.reload();

              return;
            }

            const parsed = failure.safeParse(await response.json());
            toast.error(
              parsed.success ? parsed.data.message : "Something went wrong."
            );
          });
        }}
      >
        Mark delivered
      </Button>
    </div>
  );
}
