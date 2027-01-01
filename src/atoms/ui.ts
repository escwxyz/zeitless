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

/** Whether something in `Panels` is open or moving, so its code can't wait any longer. */
export const panelWantedAtom = atom(
  (get) =>
    get(cartOpenAtom) ||
    get(filterOpenAtom) ||
    get(searchOpenAtom) ||
    get(menuOpenAtom) ||
    get(cookieSettingsOpenAtom) ||
    get(destinationOpenAtom) ||
    get(cartFlightsAtom).length > 0
);

export const chatOpenAtom = atom(false);

/** Set while this browser has a Conversation. A new number connects to it from scratch. */
export const conversationAtom = atom<number | null>(null);
