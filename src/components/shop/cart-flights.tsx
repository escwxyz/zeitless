import { useAtom } from "jotai";
import { motion } from "motion/react";

import { cartFlightsAtom } from "@/atoms/ui";
import type { CartFlight } from "@/atoms/ui";

function landing() {
  const target = document
    .querySelector("[data-cart-target]")
    ?.getBoundingClientRect();

  return target === undefined
    ? { x: innerWidth - 60, y: 28 }
    : { x: target.left + target.width / 2, y: target.top + target.height / 2 };
}

function Flight({
  flight,
  onDone,
}: {
  flight: CartFlight;
  onDone: () => void;
}) {
  const to = landing();
  const { x, y, size } = flight.from;
  const peak = Math.min(y, to.y) - 96;

  return (
    <motion.img
      alt=""
      animate={{
        x: [x - size / 2, (x + to.x) / 2 - size / 2, to.x - size / 2],
        y: [y - size / 2, peak, to.y - size / 2],
        scale: [1, 0.85, 0.3],
        opacity: [0.95, 0.95, 0.15],
      }}
      className="cart-flight border-hairline pointer-events-none fixed top-0 left-0 z-50 border object-cover shadow-md"
      onAnimationComplete={onDone}
      src={flight.src}
      style={{ "--size": `${size}px` }}
      transition={{ duration: 0.55, ease: [0.65, 0, 0.35, 1] }}
    />
  );
}

export function CartFlights() {
  const [flights, setFlights] = useAtom(cartFlightsAtom);

  if (flights.length === 0) {
    return null;
  }

  return (
    <div aria-hidden="true">
      {flights.map((flight) => (
        <Flight
          flight={flight}
          key={flight.id}
          onDone={() => {
            setFlights((current) =>
              current.filter(({ id }) => id !== flight.id)
            );
          }}
        />
      ))}
    </div>
  );
}
