import type { Order } from "@/payload-types";

/** A destination country, as Payload stores it. */
export type CountryCode = Order["shippingAddress"]["country"];

// ISO 3166-1 alpha-2 codes, which Stripe also uses for addresses
const CODES =
  "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW";

const names = new Intl.DisplayNames(["en"], { type: "region" });

export const countryName = (code: string) => names.of(code) ?? code;

export const COUNTRY_OPTIONS = CODES.split(" ")
  .map((code) => ({ label: countryName(code), value: code }))
  .toSorted((a, b) => a.label.localeCompare(b.label));

/** Countries inside the EU, where no import duties or taxes are due on delivery from Germany. */
export const EU_COUNTRIES: ReadonlySet<string> = new Set(
  "AT BE BG CY CZ DE DK EE ES FI FR GR HR HU IE IT LT LU LV MT NL PL PT RO SE SI SK".split(
    " "
  )
);

/** Whether a country code, for example from Stripe, is one the shop knows. */
export const isCountryCode = (value: string): value is CountryCode =>
  COUNTRY_OPTIONS.some((option) => option.value === value);
