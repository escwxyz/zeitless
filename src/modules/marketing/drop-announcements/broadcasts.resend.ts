import { env } from "cloudflare:workers";
import { z } from "zod";

import { resendApi } from "@/lib/resend.server";
import { DEFAULT_SITE } from "@/modules/system/site/site-defaults";

import type { Broadcast, Broadcasts } from "./broadcasts.port";

const created = z.object({ id: z.string().min(1) });

interface ResendBroadcastsOptions {
  apiKey: string;
  segmentId: string;
  /** Resend leaves out contacts who opted out of this topic. */
  topicId: string;
  from: string;
}

export function resendBroadcasts({
  apiKey,
  segmentId,
  topicId,
  from,
}: ResendBroadcastsOptions): Broadcasts {
  const call = resendApi(apiKey);

  /** As a draft, which reaches nobody. */
  async function createDraft(broadcast: Broadcast): Promise<string | null> {
    try {
      const { data } = await call("POST", "/broadcasts", {
        body: { ...broadcast, from, segment_id: segmentId, topic_id: topicId },
      });

      return created.parse(data).id;
    } catch (error) {
      console.error("Could not create Broadcast", error);

      return null;
    }
  }

  return {
    async send(broadcast) {
      const id = await createDraft(broadcast);

      if (id === null) {
        return { result: "unsent" };
      }

      try {
        await call("POST", `/broadcasts/${id}/send`, { body: {} });

        return { result: "sent", id };
      } catch (error) {
        console.error("Could not send Broadcast", id, error);
      }

      // Resend has no idempotency keys for Broadcasts, and only deletes ones it hasn't sent. So
      // deleting it proves that nobody got it, and nobody will.
      try {
        await call("DELETE", `/broadcasts/${id}`);

        return { result: "unsent" };
      } catch (error) {
        console.error("Could not take back Broadcast", id, error);

        return { result: "unknown" };
      }
    },
  };
}

/** The shop's own, or `null` where Resend isn't set up, such as in development. */
export function newsBroadcasts(): Broadcasts | null {
  const { RESEND_API_KEY: apiKey = "", RESEND_SEGMENT_ID: segmentId = "" } =
    env;

  return apiKey === "" || segmentId === ""
    ? null
    : resendBroadcasts({
        apiKey,
        segmentId,
        topicId: env.RESEND_DROP_TOPIC_ID,
        from: `${DEFAULT_SITE.name} <${env.EMAIL_FROM}>`,
      });
}
