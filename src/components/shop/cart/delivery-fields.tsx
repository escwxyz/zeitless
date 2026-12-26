import {
  needsPostalCode,
  needsRegion,
} from "@/modules/ecommerce/checkout/checkout.schema";
import type { DeliveryInput } from "@/modules/ecommerce/checkout/checkout.schema";

import { withDeliveryForm } from "./delivery-form";

const defaultValues: DeliveryInput = {
  email: "",
  name: "",
  line1: "",
  line2: "",
  postalCode: "",
  city: "",
  region: "",
  country: "",
};

interface DeliveryFieldsProps {
  countries: readonly { value: string; label: string }[];
  /** Signed in, the Order always goes to the Account's own address */
  emailLocked: boolean;
}

const props: DeliveryFieldsProps = { countries: [], emailLocked: false };

/** Who the Order is for and where it ships. */
export const DeliveryFields = withDeliveryForm({
  defaultValues,
  props,
  render({ form, countries, emailLocked }) {
    return (
      <div className="flex flex-col gap-5">
        <form.AppField name="email">
          {(field) => (
            <field.TextField
              autoComplete="email"
              hint="Order confirmation and private tracking link are sent here."
              label="Email Address"
              placeholder="you@example.com"
              problem="Enter an email address in the format you@example.com."
              readOnly={emailLocked}
              required
              type="email"
            />
          )}
        </form.AppField>

        <form.AppField name="country">
          {(field) => <field.CountryField countries={countries} />}
        </form.AppField>

        <form.AppField name="name">
          {(field) => (
            <field.TextField
              autoComplete="shipping name"
              label="Full Name"
              problem="Enter the recipient's full name."
              required
            />
          )}
        </form.AppField>

        <form.AppField name="line1">
          {(field) => (
            <field.TextField
              autoComplete="shipping address-line1"
              label="Street and House Number"
              problem="Enter a street and house number."
              required
            />
          )}
        </form.AppField>

        <form.AppField name="line2">
          {(field) => (
            <field.TextField
              autoComplete="shipping address-line2"
              label="Apartment, Floor or Company (Optional)"
              problem="Check this line."
            />
          )}
        </form.AppField>

        <form.Subscribe selector={({ values }) => values.country}>
          {(country) => (
            <>
              <div className="grid gap-5 sm:grid-cols-2">
                <form.AppField name="postalCode">
                  {(field) => (
                    <field.TextField
                      autoComplete="shipping postal-code"
                      label={
                        needsPostalCode(country)
                          ? "Postal Code"
                          : "Postal Code (Optional)"
                      }
                      problem="Enter a postal code."
                      required={needsPostalCode(country)}
                    />
                  )}
                </form.AppField>
                <form.AppField name="city">
                  {(field) => (
                    <field.TextField
                      autoComplete="shipping address-level2"
                      label="City"
                      problem="Enter a city."
                      required
                    />
                  )}
                </form.AppField>
              </div>
              <form.AppField name="region">
                {(field) => (
                  <field.TextField
                    autoComplete="shipping address-level1"
                    label={
                      needsRegion(country)
                        ? "State or Province"
                        : "State or Region (Optional)"
                    }
                    problem="Enter a state or province."
                    required={needsRegion(country)}
                  />
                )}
              </form.AppField>
            </>
          )}
        </form.Subscribe>
      </div>
    );
  },
});
