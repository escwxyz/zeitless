import { useAccountChange } from "@/hooks/use-account-change";
import { useFormSubmit } from "@/hooks/use-form-submit";

import { changeName } from "./account-changes";
import { nameSchema } from "./auth.schema";
import { SettingsError, SettingsSection } from "./settings-section.component";

export function ChangeName({ name }: { name: string }) {
  const showChange = useAccountChange();

  const { error, onSubmit, pending } = useFormSubmit(async (formData) => {
    const input = nameSchema.safeParse(Object.fromEntries(formData));

    if (!input.success) {
      return "Enter a shorter name.";
    }

    const message = await changeName(input.data.name);

    if (message === null) {
      await showChange();
    }

    return message;
  });

  return (
    <SettingsSection
      description="How we greet you here and in the chat. Parcels use the name in your shipping address."
      title="Name"
    >
      <form className="flex w-full max-w-md flex-col gap-4" onSubmit={onSubmit}>
        <div className="flex gap-3">
          <input
            aria-label="Name"
            autoComplete="name"
            className="editorial-input"
            defaultValue={name}
            maxLength={200}
            name="name"
            placeholder="Your name"
            type="text"
          />
          <button
            className="btn-secondary shrink-0"
            disabled={pending}
            type="submit"
          >
            {pending ? "Saving…" : "Save"}
          </button>
        </div>
        <SettingsError>{error}</SettingsError>
      </form>
    </SettingsSection>
  );
}
