import { Field, FieldError, FieldLabel } from "@ui-sdk/react/field";
import { OTPInput, OTPInputGroup, OTPInputSlot } from "@ui-sdk/react/otp-input";

import { useFormSubmit } from "@/hooks/use-form-submit";
import { cn } from "@/lib/utils";

import { emailCodeSchema } from "./auth.schema";
import { EMAIL_CODE_LENGTH } from "./email-code";

const SLOTS = Array.from({ length: EMAIL_CODE_LENGTH }, (_, index) => index);

/** Asks for the code in an email. */
export function CodeForm({
  action,
  className,
  label,
  onCode,
  pendingAction,
}: {
  action: string;
  className?: string;
  label: string;
  /** Resolves to an error to show, or `null` if the code was right. */
  onCode: (code: string) => Promise<string | null>;
  pendingAction: string;
}) {
  const { error, onSubmit, pending } = useFormSubmit(async (formData) => {
    const input = emailCodeSchema.safeParse(Object.fromEntries(formData));

    if (!input.success) {
      return `Enter the ${EMAIL_CODE_LENGTH} digits from the email.`;
    }

    return await onCode(input.data.code);
  });

  return (
    <form className={cn("flex flex-col gap-5", className)} onSubmit={onSubmit}>
      <Field className="flex flex-col gap-1.5" invalid={error !== null}>
        <FieldLabel className="eyebrow text-ink-muted">{label}</FieldLabel>
        <OTPInput autoFocus maxLength={EMAIL_CODE_LENGTH} name="code" required>
          <OTPInputGroup className="flex gap-2">
            {SLOTS.map((index) => (
              <OTPInputSlot
                className="otp-slot meta-mono"
                index={index}
                key={index}
              />
            ))}
          </OTPInputGroup>
        </OTPInput>
        <FieldError className="text-accent text-xs font-medium">
          {error}
        </FieldError>
      </Field>

      <button
        className="btn-primary mt-1 w-full"
        disabled={pending}
        type="submit"
      >
        {pending ? pendingAction : action}
      </button>
    </form>
  );
}
