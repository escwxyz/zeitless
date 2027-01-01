import { createFormHook } from "@tanstack/react-form";

import { CountryField, TextField } from "./address-field";
import { fieldContext, formContext } from "./address-form-context";

/** A form with an address in it, in the Cart or the Account, with the storefront's own fields. */
export const { useAppForm: useAddressForm, withFieldGroup: withAddressGroup } =
  createFormHook({
    fieldContext,
    formContext,
    fieldComponents: { CountryField, TextField },
    formComponents: {},
  });
