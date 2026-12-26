import { CaretDownIcon } from "@phosphor-icons/react";
import { z } from "zod";

import { useFieldContext } from "./delivery-form-context";

const fieldError = z.object({ message: z.string() });

/** The field's state as its input and error message show it. */
function useDeliveryField() {
  const field = useFieldContext<string>();

  const error = fieldError.safeParse(field.state.meta.errors[0]).data;

  const id = `checkout-${field.name}`;

  return { field, id, error: error?.message };
}

export function TextField({
  label,
  hint,
  problem,
  // Not empty, so CSS can tell an empty field from a valid one
  placeholder = " ",
  ...input
}: {
  label: string;
  hint?: string;
  /** What to say when the browser refuses the value, before the form is checked. */
  problem: string;
} & Pick<
  React.ComponentProps<"input">,
  "autoComplete" | "placeholder" | "readOnly" | "required" | "type"
>) {
  const { field, id, error } = useDeliveryField();
  const hintId = hint === undefined ? undefined : `${id}-hint`;
  const errorId = error === undefined ? undefined : `${id}-error`;

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label className="eyebrow text-ink-muted" htmlFor={id}>
        {label}
      </label>
      {hint === undefined ? null : (
        <span className="text-ink-muted text-xs" id={hintId}>
          {hint}
        </span>
      )}
      <input
        {...input}
        aria-describedby={
          [hintId, errorId].filter((part) => part !== undefined).join(" ") ||
          undefined
        }
        aria-invalid={error !== undefined}
        className="editorial-input read-only:bg-surface-subtle"
        id={id}
        maxLength={200}
        name={field.name}
        placeholder={placeholder}
        onBlur={field.handleBlur}
        onChange={(event) => {
          field.handleChange(event.target.value);
        }}
        value={field.state.value}
      />
      <span className="field-error-text" id={`${id}-error`}>
        {error ?? problem}
      </span>
    </div>
  );
}

export function CountryField({
  countries,
}: {
  countries: readonly { value: string; label: string }[];
}) {
  const { field, id } = useDeliveryField();

  return (
    <div className="flex flex-col gap-1.5">
      <label className="eyebrow text-ink-muted" htmlFor={id}>
        Destination Country
      </label>
      <span className="relative">
        <select
          autoComplete="shipping country"
          className="editorial-input appearance-none pr-10"
          id={id}
          name={field.name}
          onBlur={field.handleBlur}
          onChange={(event) => {
            field.handleChange(event.target.value);
          }}
          required
          value={field.state.value}
        >
          <option disabled value="">
            Choose a country
          </option>
          {countries.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <CaretDownIcon
          aria-hidden="true"
          className="text-ink-muted pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2"
        />
      </span>
    </div>
  );
}
