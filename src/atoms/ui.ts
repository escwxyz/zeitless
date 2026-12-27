import { atom } from "jotai";

export const cartOpenAtom = atom(false);

export const filterOpenAtom = atom(false);

export const searchOpenAtom = atom(false);

export const menuOpenAtom = atom(false);

export interface CartFlight {
  id: number;
  src: string;
  from: { x: number; y: number; size: number };
}

export const cartFlightsAtom = atom<CartFlight[]>([]);
