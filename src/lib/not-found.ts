import { notFound } from "@tanstack/react-router";

/** Ends a loader or server function at the nearest not-found boundary, with a 404. */
export function pageNotFound(): never {
  // Throws TanStack's not-found object itself
  notFound({ throw: true });

  // Not reached; `notFound`'s declared return type doesn't say it throws
  throw new Error("Not found");
}
