import { CheckCircleIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { useFormSubmit } from "@/hooks/use-form-submit";
import { parseReminderForm } from "@/modules/marketing/drop-reminders/drop-reminder.schema";
import { remindMeOfDrop } from "@/modules/marketing/drop-reminders/drop-reminders.function";
import { capture } from "@/modules/system/analytics/analytics";
import { useHumanCheck } from "@/modules/system/human-check/use-human-check.component";

export function DropReminderForm({ dropId }: { dropId: string }) {
  const [onList, setOnList] = useState(false);

  const { start, widget, withToken } = useHumanCheck("drop-reminder");

  const { error, onSubmit, pending } = useFormSubmit(async (formData) => {
    const form = parseReminderForm(formData);

    if (!form.success) {
      return form.error.issues[0]?.message ?? "Check your email and consent.";
    }

    const { email } = form.data;

    const failure = await withToken(
      async (token) =>
        await remindMeOfDrop({
          data: { email, drop: dropId, consent: true, token },
        })
    );

    setOnList(failure === null);

    if (failure === null) {
      capture("drop:reminder_create", { drop_id: dropId });
    }

    return failure;
  });

  if (onList) {
    return (
      <div className="border-status-ok/35 bg-status-ok-soft text-status-ok inline-flex items-center gap-2.5 border px-5 py-3.5 text-sm font-medium">
        <CheckCircleIcon aria-hidden="true" className="size-4" weight="fill" />
        <span>Drop Reminder confirmed. We will email you once at release.</span>
      </div>
    );
  }

  return (
    <form
      className="border-hairline bg-surface-elevated/92 flex w-full max-w-md flex-col gap-3.5 border p-5 text-left backdrop-blur-xs"
      onSubmit={onSubmit}
    >
      <div className="flex flex-col gap-1.5">
        <label className="eyebrow text-ink-muted" htmlFor="drop-reminder-email">
          Drop Reminder Email
        </label>
        <span className="text-ink-muted text-xs" id="drop-reminder-hint">
          One email at release. Format: you@example.com
        </span>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="flex-1">
            <input
              aria-describedby="drop-reminder-hint"
              autoComplete="email"
              className="editorial-input"
              id="drop-reminder-email"
              name="email"
              onFocus={start}
              placeholder="you@example.com"
              required
              type="email"
            />
            <span className="field-error-text mt-1">
              Enter a valid email address.
            </span>
          </div>
          <button
            className="btn-primary shrink-0"
            disabled={pending}
            type="submit"
          >
            {pending ? "Saving…" : "Remind Me"}
          </button>
        </div>
        {widget}
      </div>

      <label className="text-ink-secondary flex items-start gap-3 text-xs leading-relaxed">
        <input
          className="accent-ink mt-0.5 size-4 shrink-0"
          name="consent"
          required
          type="checkbox"
        />
        <span>Email me once when this Drop is released. Nothing else.</span>
      </label>

      {error === null ? null : (
        <p className="text-accent text-xs font-medium" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
