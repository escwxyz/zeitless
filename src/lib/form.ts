import { z } from "zod";

/** A parser for what a form submits, from its `FormData`. */
export const formParser = <Fields extends Record<string, z.ZodType>>(
  form: Fields
) => {
  const schema = z.object(form);

  return (formData: FormData) => schema.safeParse(Object.fromEntries(formData));
};
