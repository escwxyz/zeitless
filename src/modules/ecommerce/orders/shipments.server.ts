import type { BasePayload } from "payload";

import { relationId } from "@/lib/relations";
import { CommerceError } from "@/modules/ecommerce/commerce/commerce-error";
import { asCommerce } from "@/modules/ecommerce/commerce/commerce.access";
import type { StateMoves } from "@/modules/ecommerce/commerce/state-moves.d1";
import { trackingUrl } from "@/modules/system/notifications/email-message";
import type { Notifications } from "@/modules/system/notifications/email.queue";
import type { Order, Shipment } from "@/payload-types";

import { findOrder } from "./orders.server";

/** The title a Piece is shown with when it can no longer be found. */
export const UNKNOWN_PIECE_TITLE = "Piece";

/** An Order's sent Shipments, oldest first. */
export async function sentShipments(
  payload: BasePayload,
  orderId: string
): Promise<Shipment[]> {
  const { docs } = await payload.find({
    collection: "shipments",
    where: {
      and: [{ order: { equals: orderId } }, { sentAt: { exists: true } }],
    },
    sort: "sentAt",
    depth: 0,
    pagination: false,
    overrideAccess: true,
  });

  return docs;
}

/** The Pieces travelling in these Shipments. */
export const piecesIn = (shipments: readonly Shipment[]): Set<string> =>
  new Set(
    shipments.flatMap(({ pieces }) => pieces.map((piece) => relationId(piece)!))
  );

/** The Pieces of an Order that already travel in a sent Shipment. */
export async function shippedPieces(
  payload: BasePayload,
  orderId: string
): Promise<Set<string>> {
  return piecesIn(await sentShipments(payload, orderId));
}

/** When the last of these Shipments reached the Customer, or `null` while none has. */
export const lastArrival = (shipments: readonly Shipment[]): string | null =>
  shipments
    .flatMap(({ deliveredAt }) => deliveredAt ?? [])
    .toSorted()
    .at(-1) ?? null;

/**
 * When the last of an Order's Shipments reached the Customer, which starts the Withdrawal
 * period, or `null` while none has.
 */
export async function lastDeliveredAt(
  payload: BasePayload,
  orderId: string
): Promise<string | null> {
  const { docs } = await payload.find({
    collection: "shipments",
    where: {
      and: [{ order: { equals: orderId } }, { deliveredAt: { exists: true } }],
    },
    sort: "-deliveredAt",
    limit: 1,
    depth: 0,
    select: { deliveredAt: true },
    overrideAccess: true,
  });

  return docs[0]?.deliveredAt ?? null;
}

/** Why these Pieces can't leave in a new Shipment of the Order, or `null` if they can. */
export async function shipmentProblem(
  payload: BasePayload,
  order: Order,
  pieces: readonly string[]
): Promise<CommerceError | null> {
  if (order.state !== "confirmed") {
    return new CommerceError(
      "not-shippable",
      order.state === "paid"
        ? "Only a Confirmed Order can ship. Its Cancellation Window is still open."
        : "Only a Confirmed Order with Pieces left to send can ship."
    );
  }

  if (pieces.length === 0) {
    return new CommerceError(
      "empty-shipment",
      "A Shipment carries at least one Piece."
    );
  }

  const ordered = new Set(order.lines.map(({ piece }) => relationId(piece)!));

  if (pieces.some((piece) => !ordered.has(piece))) {
    return new CommerceError(
      "foreign-piece",
      "A Piece in this Shipment is not in this Order."
    );
  }

  const shipped = await shippedPieces(payload, order.id);

  if (pieces.some((piece) => shipped.has(piece))) {
    return new CommerceError(
      "already-shipped",
      "A Piece in this Shipment is already in another Shipment."
    );
  }

  return null;
}

/** The carrier and tracking number Staff entered, trimmed. Both are required. */
function tracking(carrier: string, trackingNumber: string) {
  const entered = {
    carrier: carrier.trim(),
    trackingNumber: trackingNumber.trim(),
  };

  if (entered.carrier === "" || entered.trackingNumber === "") {
    throw new CommerceError(
      "tracking-missing",
      "Enter a carrier and a tracking number."
    );
  }

  return entered;
}

const isSet = (value: string | null | undefined) => (value ?? "") !== "";

export interface ShipmentsDeps {
  payload: BasePayload;
  moves: Pick<StateMoves, "sendShipment" | "deliverShipment">;
  notifications: Notifications;
}

/** An Order's Pieces leave in one or more Shipments, each sent and delivered on its own. */
export function createShipments({
  payload,
  moves,
  notifications,
}: ShipmentsDeps) {
  const findShipment = async (id: string): Promise<Shipment> =>
    await payload.findByID({
      collection: "shipments",
      id,
      depth: 0,
      ...asCommerce,
    });

  /** Tells the Customer about a sent Shipment: its Pieces, its tracking and whether more follow. */
  async function notify(shipment: Shipment): Promise<void> {
    const order = await findOrder(payload, relationId(shipment.order)!);
    const pieceIds = shipment.pieces.map((piece) => relationId(piece)!);

    const [{ docs: pieces }, shipped] = await Promise.all([
      payload.find({
        collection: "pieces",
        where: { id: { in: pieceIds } },
        depth: 0,
        pagination: false,
        select: { title: true },
        overrideAccess: true,
      }),
      shippedPieces(payload, order.id),
    ]);

    const titles = new Map(pieces.map(({ id, title }) => [id, title]));

    await notifications.send({
      kind: "order-shipped",
      to: order.email,
      orderNumber: order.orderNumber,
      pieces: pieceIds.map((id) => titles.get(id) ?? UNKNOWN_PIECE_TITLE),
      moreToFollow: order.lines.some(
        ({ piece }) => !shipped.has(relationId(piece)!)
      ),
      carrier: shipment.carrier,
      trackingNumber: shipment.trackingNumber,
      trackingUrl: trackingUrl(shipment.carrier, shipment.trackingNumber),
    });
  }

  /** Records a Shipment Staff created as sent, which ships its Order once it is complete. */
  async function recordShipmentSent(shipmentId: string): Promise<Shipment> {
    const shipment = await findShipment(shipmentId);
    const orderId = relationId(shipment.order)!;

    if (!(await moves.sendShipment(shipment.id, orderId))) {
      // Another Shipment or a cancellation won the race: say which, and leave no unsent Shipment
      await payload.delete({
        collection: "shipments",
        id: shipment.id,
        ...asCommerce,
      });

      throw (
        (await shipmentProblem(
          payload,
          await findOrder(payload, orderId),
          shipment.pieces.map((piece) => relationId(piece)!)
        )) ?? new CommerceError("not-shippable", "This Shipment can't be sent.")
      );
    }

    const sent = await findShipment(shipment.id);
    await notify(sent);

    return sent;
  }

  /** Staff sent some of a Confirmed Order's Pieces in one Shipment. */
  async function sendShipment(
    orderId: string,
    pieces: readonly string[],
    carrier: string,
    trackingNumber: string
  ): Promise<Shipment> {
    const entered = tracking(carrier, trackingNumber);

    const problem = await shipmentProblem(
      payload,
      await findOrder(payload, orderId),
      pieces
    );

    if (problem !== null) {
      throw problem;
    }

    const shipment = await payload.create({
      collection: "shipments",
      data: { order: orderId, pieces: [...pieces], ...entered },
      depth: 0,
      ...asCommerce,
    });

    return await recordShipmentSent(shipment.id);
  }

  /**
   * A Shipment reached the Customer. The last one to arrive delivers the Order, which starts the
   * 14-day Withdrawal period.
   */
  async function markShipmentDelivered(shipmentId: string): Promise<Shipment> {
    if (!(await moves.deliverShipment(shipmentId))) {
      const shipment = await findShipment(shipmentId);

      throw isSet(shipment.deliveredAt)
        ? new CommerceError(
            "already-delivered",
            "This Shipment has already been delivered."
          )
        : new CommerceError(
            "not-sent",
            "Only a sent Shipment can be delivered."
          );
    }

    return await findShipment(shipmentId);
  }

  /** Staff corrected a sent Shipment's carrier or tracking number. The Customer is told again. */
  async function correctShipment(
    shipmentId: string,
    carrier: string,
    trackingNumber: string
  ): Promise<Shipment> {
    const entered = tracking(carrier, trackingNumber);
    const shipment = await findShipment(shipmentId);

    if (!isSet(shipment.sentAt)) {
      throw new CommerceError("not-sent", "This Shipment hasn't been sent.");
    }

    const corrected = await payload.update({
      collection: "shipments",
      id: shipmentId,
      data: entered,
      depth: 0,
      ...asCommerce,
    });

    await notify(corrected);

    return corrected;
  }

  return {
    sendShipment,
    recordShipmentSent,
    correctShipment,
    markShipmentDelivered,
  };
}
