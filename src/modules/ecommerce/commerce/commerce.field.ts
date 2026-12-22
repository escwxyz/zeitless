import type { FieldAccess, NumberField } from "payload";

import { BASE_CURRENCY } from "@/modules/ecommerce/pricing/currencies";

export const never: FieldAccess = () => false;

/**
 * For fields only the commerce module writes, through the Local API with access overridden.
 * Staff and Customers can read them where the collection lets them, but never set them.
 */
export const writtenByCommerce = { create: never, update: never } as const;

type AmountFieldOptions = Pick<
  NumberField,
  "name" | "label" | "required" | "index" | "access" | "admin"
>;

const isWholeCents = (value: number) => Number.isInteger(value) && value >= 0;

/**
 * An amount in minor units of a Checkout's or Order's own currency, written by the commerce
 * module.
 */
export function chargedAmountField({
  admin,
  ...field
}: AmountFieldOptions): NumberField {
  return {
    ...field,
    type: "number",
    access: writtenByCommerce,
    admin: {
      readOnly: true,
      description: "In cents of the currency charged.",
      ...admin,
    },
  };
}

/**
 * An amount of money in minor units (cents) of the Base Currency, so arithmetic stays exact.
 */
export function moneyField({
  admin,
  ...field
}: AmountFieldOptions): NumberField {
  return {
    ...field,
    type: "number",
    min: 0,
    admin: {
      step: 1,
      description: `${BASE_CURRENCY} in cents: 8500 is €85.00.`,
      ...admin,
    },
    validate: (value: number | null | undefined) => {
      if (value === null || value === undefined) {
        return field.required === true ? "This amount is required." : true;
      }

      return isWholeCents(value)
        ? true
        : "Enter a whole number of cents, 0 or more.";
    },
  };
}
