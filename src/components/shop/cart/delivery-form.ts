import { createFormHook } from "@tanstack/react-form";

import { CountryField, TextField } from "./delivery-field";
import { fieldContext, formContext } from "./delivery-form-context";

/** The Cart's delivery form, with the storefront's own fields. */
export const { useAppForm: useDeliveryForm, withForm: withDeliveryForm } =
  createFormHook({
    fieldContext,
    formContext,
    fieldComponents: { CountryField, TextField },
    formComponents: {},
  });
