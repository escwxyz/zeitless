import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { HUMAN_CHECK_FAILED } from "@/modules/system/human-check/human-check";

/**
 * Asks for the shop's news. Nothing but a link to confirm is sent until they do. Resolves to an
 * error message, or `null` on success.
 */
export const signUpForNews = createServerFn({ method: "POST" })
  .validator(z.object({ email: z.email(), token: z.string() }))
  .handler(async ({ data }) => {
    const [{ getSubscribers }, { isHumanRequest }] = await Promise.all([
      import("./subscribers.server"),
      import("@/modules/system/human-check/request.server"),
    ]);

    if (!(await isHumanRequest(data.token, "news-sign-up"))) {
      return HUMAN_CHECK_FAILED;
    }

    await getSubscribers().requestNews(data.email);

    return null;
  });

/** Confirms a sign-up. Resolves to whether the link still worked. */
export const confirmNewsSignUp = createServerFn({ method: "POST" })
  .validator(z.object({ token: z.string() }))
  .handler(async ({ data }) => {
    const { getSubscribers } = await import("./subscribers.server");

    return await getSubscribers().confirmNews(data.token);
  });
