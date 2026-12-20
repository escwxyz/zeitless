import { toast } from "@payloadcms/ui";
import type { Data, FormState } from "payload";
import { useTransition } from "react";

/**
 * An `onSubmit` for Payload's `<Form>`, which calls it with the field values once its own
 * client-side validation passes. `action` resolves to an error message, shown as a toast like
 * Payload's own auth screens do, or `null` on success.
 */
export function useAuthSubmit(action: (data: Data) => Promise<string | null>) {
  const [pending, startTransition] = useTransition();

  function onSubmit(_fields: FormState, data: Data) {
    startTransition(async () => {
      const message = await action(data);

      if (message !== null) {
        toast.error(message);
      }
    });
  }

  return { onSubmit, pending };
}
