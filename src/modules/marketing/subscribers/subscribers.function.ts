import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/** Asks for the shop's news. Nothing is sent until the emailed link is confirmed. */
export const signUpForNews = createServerFn({ method: "POST" })
  .validator(z.object({ email: z.email() }))
  .handler(async ({ data }) => {
    const { getSubscribers } = await import("./subscribers.server");

    await getSubscribers().requestNews(data.email);
  });

/** Confirms a sign-up. Resolves to whether the link still worked. */
export const confirmNewsSignUp = createServerFn({ method: "POST" })
  .validator(z.object({ token: z.string() }))
  .handler(async ({ data }) => {
    const { getSubscribers } = await import("./subscribers.server");

    return await getSubscribers().confirmNews(data.token);
  });
