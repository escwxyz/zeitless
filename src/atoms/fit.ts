import { atomWithStorage } from "jotai/utils";

/**
 * "Your fit": the Customer's own measurements, by Category then measurement name, in
 * centimetres. Kept in this browser only and never sent anywhere (DESIGN.md §8).
 */
export const yourFitAtom = atomWithStorage<
  Record<string, Record<string, number>>
>("your-fit", {});

/** Whether the Field Tag overlays "your fit" on its rulers. */
export const showYourFitAtom = atomWithStorage("your-fit-shown", false);
