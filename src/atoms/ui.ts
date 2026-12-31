import { atom } from "jotai";

export const cartOpenAtom = atom(false);

export const filterOpenAtom = atom(false);

export const searchOpenAtom = atom(false);

export const menuOpenAtom = atom(false);

export const cookieSettingsOpenAtom = atom(false);

export const destinationOpenAtom = atom(false);

export interface CartFlight {
  id: number;
  src: string;
  from: { x: number; y: number; size: number };
}

export const cartFlightsAtom = atom<CartFlight[]>([]);

export const chatOpenAtom = atom(false);

/** Set while this browser has a Conversation. A new number connects to it from scratch. */
export const conversationAtom = atom<number | null>(null);
