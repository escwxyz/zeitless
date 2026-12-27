import type { ErrorComponentProps } from "@tanstack/react-router";
import { Link, useRouter } from "@tanstack/react-router";
import { useTransition } from "react";

/** The storefront's 500: something failed while loading or rendering a page. */
export function OutOfOrder({ error }: Pick<ErrorComponentProps, "error">) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <main
      className="mx-auto flex min-h-[70dvh] max-w-3xl flex-col items-start justify-center gap-6 px-5 py-20 md:px-10"
      id="main"
    >
      <p className="eyebrow text-accent">500 · Something Broke</p>
      <h1 className="font-editorial text-display text-ink">
        A seam came undone.
      </h1>
      <p className="text-ink-secondary max-w-md text-base text-pretty">
        This page failed to load, and the fault is ours. Your Cart is safe. Try
        again, or come back in a few minutes.
      </p>
      {import.meta.env.DEV ? (
        <pre className="meta-mono border-hairline bg-surface-subtle text-ink-secondary max-w-full overflow-x-auto border p-4">
          {error instanceof Error ? error.message : String(error)}
        </pre>
      ) : null}
      <div className="flex flex-wrap gap-3 pt-2">
        <button
          className="btn-primary"
          disabled={pending}
          onClick={() => {
            // Runs the loaders again, which also clears the error boundary
            startTransition(async () => {
              await router.invalidate();
            });
          }}
          type="button"
        >
          {pending ? "Trying again…" : "Try Again"}
        </button>
        <Link className="btn-secondary" to="/shop">
          Browse Catalogue
        </Link>
      </div>
    </main>
  );
}
