import { env } from "cloudflare:workers";

/**
 * Where Staff choose a password. Better Auth's URL is this site's own address in every
 * environment, while `SHOP_URL` is the live shop's even in development.
 */
export const resetPasswordUrl = (token: string) =>
  new URL(`/admin/reset/${token}`, env.BETTER_AUTH_URL).href;

/** Payload's "forgot password" email, in the shop's own template. */
export async function staffPasswordEmail(
  args: { token?: string; user?: { email?: string } } | undefined
) {
  const { renderEmail } =
    await import("@/modules/system/notifications/email-render.server");

  return await renderEmail({
    kind: "staff-password",
    to: args?.user?.email ?? "",
    url: resetPasswordUrl(args?.token ?? ""),
    invited: false,
  });
}
