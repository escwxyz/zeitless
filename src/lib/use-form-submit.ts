import { useState, useTransition } from "react";

/**
 * Runs `action` with the form's data on submit. The action resolves to an error message to
 * show, or `null` on success. Unlike a form `action`, it doesn't reset the inputs.
 */
export function useFormSubmit(
  action: (formData: FormData) => Promise<string | null>
) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);

    startTransition(async () => {
      const message = await action(formData);

      startTransition(() => {
        setError(message);
      });
    });
  }

  return { error, onSubmit, pending };
}
