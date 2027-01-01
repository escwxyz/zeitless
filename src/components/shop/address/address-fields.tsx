import {
  blankAddress,
  needsPostalCode,
  needsRegion,
} from "@/modules/ecommerce/shipping/address.schema";

import { withAddressGroup } from "./address-form";

interface AddressFieldsProps {
  countries: readonly { value: string; label: string }[];
  /** As browsers tell a saved shipping address from a billing one. */
  purpose: "billing" | "shipping";
}

const props: AddressFieldsProps = { countries: [], purpose: "shipping" };

/** A Shipping or Invoice Address within a form. */
export const AddressFields = withAddressGroup({
  defaultValues: blankAddress(),
  props,
  render({ group, countries, purpose }) {
    return (
      <div className="flex flex-col gap-5">
        <group.AppField name="country">
          {(field) => (
            <field.CountryField
              autoComplete={`${purpose} country`}
              countries={countries}
              label={purpose === "shipping" ? "Destination Country" : "Country"}
            />
          )}
        </group.AppField>

        <group.AppField name="name">
          {(field) => (
            <field.TextField
              autoComplete={`${purpose} name`}
              label="Full Name"
              problem="Enter a full name."
              required
            />
          )}
        </group.AppField>

        <group.AppField name="line1">
          {(field) => (
            <field.TextField
              autoComplete={`${purpose} address-line1`}
              label="Street and House Number"
              problem="Enter a street and house number."
              required
            />
          )}
        </group.AppField>

        <group.AppField name="line2">
          {(field) => (
            <field.TextField
              autoComplete={`${purpose} address-line2`}
              label="Apartment, Floor or Company (Optional)"
              problem="Check this line."
            />
          )}
        </group.AppField>

        <group.Subscribe selector={({ values }) => values.country}>
          {(country) => (
            <>
              <div className="grid gap-5 sm:grid-cols-2">
                <group.AppField name="postalCode">
                  {(field) => (
                    <field.TextField
                      autoComplete={`${purpose} postal-code`}
                      label={
                        needsPostalCode(country)
                          ? "Postal Code"
                          : "Postal Code (Optional)"
                      }
                      problem="Enter a postal code."
                      required={needsPostalCode(country)}
                    />
                  )}
                </group.AppField>
                <group.AppField name="city">
                  {(field) => (
                    <field.TextField
                      autoComplete={`${purpose} address-level2`}
                      label="City"
                      problem="Enter a city."
                      required
                    />
                  )}
                </group.AppField>
              </div>
              <group.AppField name="region">
                {(field) => (
                  <field.TextField
                    autoComplete={`${purpose} address-level1`}
                    label={
                      needsRegion(country)
                        ? "State or Province"
                        : "State or Region (Optional)"
                    }
                    problem="Enter a state or province."
                    required={needsRegion(country)}
                  />
                )}
              </group.AppField>
            </>
          )}
        </group.Subscribe>
      </div>
    );
  },
});
