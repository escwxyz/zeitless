import { useId } from "react";

import { useFormSubmit } from "@/hooks/use-form-submit";
import type { WithdrawalView } from "@/modules/ecommerce/orders/withdrawal-view.server";
import { withdrawalForm } from "@/modules/ecommerce/orders/withdrawal.schema";
import type { WithdrawalFormInput } from "@/modules/ecommerce/orders/withdrawal.schema";

/** Sends a Withdrawal. Resolves to an error to show, or `null` once the shop has it. */
export type Withdraw = (input: WithdrawalFormInput) => Promise<string | null>;

/**
 * What a Customer confirms to withdraw: their name, the Pieces and where the confirmation goes.
 * The law fixes these, the two steps and that we never ask why (§ 356a BGB).
 */
export function WithdrawalForm({
  defaultName,
  email,
  onBack,
  onWithdraw,
  orderNumber,
  pieces,
}: {
  orderNumber: string;
  email: string;
  pieces: WithdrawalView["pieces"];
  defaultName?: string;
  onWithdraw: Withdraw;
  onBack: () => void;
}) {
  const id = useId();

  const { error, onSubmit, pending } = useFormSubmit(async (formData) => {
    const input = withdrawalForm.safeParse({
      name: formData.get("name"),
      pieces: formData.getAll("pieces"),
    });

    return input.success
      ? await onWithdraw(input.data)
      : (input.error.issues[0]?.message ?? "Check your name and the Pieces.");
  });

  return (
    <form className="flex flex-col gap-5" onSubmit={onSubmit}>
      <p className="text-ink text-sm">
        I withdraw from the contract for these Pieces of Order{" "}
        <span className="meta-mono">{orderNumber}</span>:
      </p>

      <fieldset className="flex flex-col gap-1">
        <legend className="eyebrow text-ink-muted mb-2">Pieces</legend>
        {pieces.map((piece) => (
          <label
            className="text-ink flex min-h-11 items-center gap-3 text-sm"
            key={piece.id}
          >
            <input
              className="accent-ink size-4 shrink-0"
              defaultChecked
              name="pieces"
              type="checkbox"
              value={piece.id}
            />
            {piece.title}
          </label>
        ))}
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <label className="eyebrow text-ink-muted" htmlFor={`${id}-name`}>
          Your Name
        </label>
        <input
          autoComplete="name"
          className="editorial-input"
          defaultValue={defaultName}
          id={`${id}-name`}
          maxLength={200}
          name="name"
          required
          type="text"
        />
        <span className="field-error-text">Enter your name.</span>
      </div>

      <p className="text-ink-secondary text-sm">
        We email the confirmation, with the date and time, to{" "}
        <span className="text-ink break-all">{email}</span>.
      </p>

      {error === null ? null : (
        <p className="text-accent text-sm font-medium" role="alert">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        <button className="btn-primary" disabled={pending} type="submit">
          {pending ? "Sending…" : "Confirm withdrawal"}
        </button>
        <button
          className="btn-secondary"
          disabled={pending}
          onClick={onBack}
          type="button"
        >
          Back
        </button>
      </div>
    </form>
  );
}
