import { z } from "zod";

/** `?redirect=` after signing in, kept only when it is a path on this site. */
export const redirectSearchSchema = z.object({
  redirect: z
    .string()
    .regex(/^\/(?!\/)/u)
    .optional()
    .catch(undefined),
});

/** Pages with a sign-in form, where a failed Google sign-in returns with `?error=`. */
export const authSearchSchema = redirectSearchSchema.extend({
  error: z.string().optional().catch(undefined),
});

export const signInSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
});

export const signUpSchema = z.object({
  name: z.string().trim().min(1),
  email: z.email(),
  password: z.string().min(8),
});
