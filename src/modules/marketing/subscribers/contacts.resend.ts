import { env } from "cloudflare:workers";

import { resendApi } from "@/lib/resend.server";

import type { NewsContacts } from "./contacts.port";

const contact = (email: string) => `/contacts/${encodeURIComponent(email)}`;

/** Resend's contacts, in the segment its Broadcasts go to. The key needs full access. */
export function resendContacts(
  apiKey: string,
  segmentId: string,
  topicIds: string[]
): NewsContacts {
  const call = resendApi(apiKey);

  const topics = topicIds.map((id) => ({ id, subscription: "opt_in" }));

  return {
    async subscribe(email) {
      const { status } = await call("PATCH", contact(email), {
        body: { unsubscribed: false },
        accept: [404],
      });

      if (status === 404) {
        await call("POST", "/contacts", {
          body: {
            email,
            unsubscribed: false,
            segments: [{ id: segmentId }],
            topics,
          },
        });

        return;
      }

      // They may have opted out of one topic only, which `unsubscribed` says nothing about
      await call("PATCH", `${contact(email)}/topics`, { body: topics });
      // 409: already in the segment
      await call("POST", `${contact(email)}/segments/${segmentId}`, {
        accept: [409],
      });
    },

    async remove(email) {
      await call("DELETE", contact(email), { accept: [404] });
    },
  };
}

/** The shop's own list, or `null` where Resend isn't set up, such as in development. */
export function newsContacts(): NewsContacts | null {
  const { RESEND_API_KEY: apiKey = "", RESEND_SEGMENT_ID: segmentId = "" } =
    env;

  return apiKey === "" || segmentId === ""
    ? null
    : resendContacts(apiKey, segmentId, [
        env.RESEND_NEWSLETTER_TOPIC_ID,
        env.RESEND_DROP_TOPIC_ID,
      ]);
}
